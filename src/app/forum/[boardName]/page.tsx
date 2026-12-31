import { redirect } from "next/navigation";

/** Boards are part of the one Community page now. Old links still land in the right place. */
export default function BoardPage({ params }: { params: { boardName: string } }) {
  redirect(`/community?board=${encodeURIComponent(params.boardName)}`);
}
