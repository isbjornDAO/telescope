import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { BearWalk } from "@/components/bear-walk";

export default function NotFound() {
  return (
    <section className="lost">
      <h1 className="page-title">Lost? So is the bear.</h1>
      <p>This page is not here any more.</p>
      <Link href="/" className={buttonVariants()}>
        Take me home
      </Link>
      <BearWalk immersive defaultSize={120} />
    </section>
  );
}
