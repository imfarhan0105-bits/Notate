import { api } from "@/convex/_generated/api";
import { auth, currentUser, clerkClient } from "@clerk/nextjs/server";
import { Liveblocks } from "@liveblocks/node";

import { ConvexHttpClient } from "convex/browser";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

const liveblocks = new Liveblocks({
    secret: process.env.NEXT_PUBLIC_LIVEBLOCKS_SECRET_KEY!,
});

export async function POST(request: Request) {
    const authorization = await auth();
    const user = await currentUser();

    if (!authorization || !user) {
        return new Response("Unauthorized", { status: 401 });
    }

    const { room } = await request.json();
    const board = await convex.query(api.board.get, { id: room });

    if (board?.orgId !== authorization.orgId) {

        const client = await clerkClient();
        const memberships = await client.users.getOrganizationMembershipList({
            userId: user.id,
        });

        const hasMembership = memberships.data.some(
            (m) => m.organization.id === board?.orgId
        );

        if (!hasMembership) {
            return new Response("Unauthorized", { status: 401 });
        }
    }

    const userInfo = {
        name:
            user.firstName ||
            user.emailAddresses[0]?.emailAddress?.split("@")[0] ||
            "Team Member",
        picture: user.imageUrl!,
    };

    const session = liveblocks.prepareSession(user.id, {
        userInfo,
    });

    if (room) {
        session.allow(room, session.FULL_ACCESS);
    }

    const { status, body } = await session.authorize();
    return new Response(body, { status });
}
