import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { BearWalk } from "@/components/bear-walk";

export default function NotFound() {
  return (
    <>
      <div className="flex min-h-[55vh] flex-col items-center justify-center px-4 text-center">
        <h1 className="max-w-[12ch] text-5xl font-black leading-none tracking-tighter sm:text-7xl">
          Lost? So is the bear.
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          This page is not here any more.
        </p>
        <Link
          href="/"
          className={buttonVariants({ className: "mt-8" })}
        >
          Take me home
        </Link>
      </div>

      <BearWalk immersive screenWalk defaultSize={120} />
    </>
  );
}
