import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
const images = [
    "/placeholders/1.svg",
    "/placeholders/2.svg",
    "/placeholders/3.svg",
    "/placeholders/4.svg",
    "/placeholders/5.svg",
    "/placeholders/6.svg",
    "/placeholders/7.svg",
    "/placeholders/8.svg",
    "/placeholders/9.svg",
    "/placeholders/10.svg",
];

export const create = mutation({
    args: {
        orgId: v.string(),
        title: v.string(),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized");
        }

        const randomImage = images[Math.floor(Math.random() * images.length)];
        const board = await ctx.db.insert("boards", {
            title: args.title,
            orgId: args.orgId,
            authorId: identity.subject,
            authorName: identity.name!,
            imageUrl: randomImage,
        });

        return board;
    },
});

export const remove = mutation({
    args: {
        id: v.id("boards"),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized");
        }
        const userId = identity.subject;
        const existingFavorite = await ctx.db
            .query("userFavorites")
            .withIndex("by_user_board", (q) =>
                q.eq("userId", userId).eq("boardId", args.id)
            )
            .unique();

        if (existingFavorite) {
            await ctx.db.delete(existingFavorite._id);
        }

        const board = await ctx.db.get(args.id);
        if (board?.authorId !== userId) throw new Error("Unauthorized");

        await ctx.db.delete(args.id);
    },
});

export const update = mutation({
    args: {
        id: v.id("boards"),
        title: v.string(),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized");
        }

        const title = args.title.trim();
        if (!title) throw new Error("Title is required");

        if (title.length > 60)
            throw new Error("Title cannot be longer than 60 characters");

        return await ctx.db.patch(args.id, { title: args.title });
    },
});

export const favorite = mutation({
    args: {
        id: v.id("boards"),
        orgId: v.string(),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized");
        }

        const board = await ctx.db.get(args.id);
        if (!board) {
            throw new Error("Board not found");
        }

        const userId = identity.subject;

        const existingFavorite = await ctx.db
            .query("userFavorites")
            .withIndex("by_user_board", (q) =>
                q.eq("userId", userId).eq("boardId", board._id)
            )
            .unique();

        if (existingFavorite) throw new Error("Board already favorited");
        await ctx.db.insert("userFavorites", {
            userId,
            boardId: board._id,
            orgId: args.orgId,
        });

        return board;
    },
});

export const unfavorite = mutation({
    args: {
        id: v.id("boards"),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized");
        }

        const board = await ctx.db.get(args.id);
        if (!board) {
            throw new Error("Board not found");
        }

        const userId = identity.subject;

        const existingFavorite = await ctx.db
            .query("userFavorites")
            .withIndex("by_user_board", (q) =>
                q.eq("userId", userId).eq("boardId", board._id)
            )
            .unique();

        if (!existingFavorite) throw new Error("Favorited board not found");

        await ctx.db.delete(existingFavorite._id);

        return board;
    },
});

export const get = query({
    args: {
        id: v.id("boards"),
    },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});

export const getTotalBoardCountOfOrg = query({
    args: {
        orgId: v.string(),
    },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("boards")
            .withIndex("by_org", (q) => q.eq("orgId", args.orgId))
            .collect()
            .then((boards) => boards.length);
    },
});

export const getByOrg = query({
    args: {
        orgId: v.string(),
        search: v.optional(v.string()),
        favorites: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized");
        }

        const userId = identity.subject;
        let boards;

        // If search is provided, use search index
        if (args.search) {
            boards = await ctx.db
                .query("boards")
                .withSearchIndex("search_title", (q) =>
                    q.search("title", args.search!).eq("orgId", args.orgId)
                )
                .collect();
        } else {
            // Otherwise, use regular index
            boards = await ctx.db
                .query("boards")
                .withIndex("by_org", (q) => q.eq("orgId", args.orgId))
                .collect();
        }

        // If favorites filter is requested, filter to only favorited boards
        if (args.favorites) {
            const userFavorites = await ctx.db
                .query("userFavorites")
                .withIndex("by_user_org", (q) =>
                    q.eq("userId", userId).eq("orgId", args.orgId)
                )
                .collect();

            const favoriteBoardIds = new Set(
                userFavorites.map((fav) => fav.boardId)
            );
            boards = boards.filter((board) =>
                favoriteBoardIds.has(board._id)
            );
        }

        // Get all user favorites for this org to determine isFavorite
        const userFavorites = await ctx.db
            .query("userFavorites")
            .withIndex("by_user_org", (q) =>
                q.eq("userId", userId).eq("orgId", args.orgId)
            )
            .collect();

        const favoriteBoardIds = new Set(
            userFavorites.map((fav) => fav.boardId)
        );

        // Return boards with isFavorite field
        return boards.map((board) => ({
            ...board,
            isFavorite: favoriteBoardIds.has(board._id),
        }));
    },
});
