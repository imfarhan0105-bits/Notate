"use client";

import { use } from "react";
import { Canvas } from "./_components/canvas";
import { Room } from "@/components/room";
import { Loading } from "./_components/loading";
import { useEffect } from "react";
interface BoardIdPageProps {
    params: Promise<{ boardId: string }>;
}

const BoardIdPage = ({ params }: BoardIdPageProps) => {
    const { boardId } = use(params);
    
    useEffect(() => {
        document.title = `Board - Notate`;
    }, []);

    return (
        <Room roomId={boardId} fallback={<Loading />}>
            <Canvas boardId={boardId} />
        </Room>
    );
};

export default BoardIdPage;
