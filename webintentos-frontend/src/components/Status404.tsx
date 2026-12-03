import { useEffect } from "react";
import { Link } from "react-router-dom";

import { BrandMark } from "@/components/BrandMark";
import { Button } from "@/components/ui/button";
import { useNotFoundStore } from "@/store/NotFoundStore";

function Status404() {
  const showNotFound = useNotFoundStore((state) => state.showNotFound);
  const hideNotFound = useNotFoundStore((state) => state.hideNotFound);

  // Full-bleed routes (the studio, the editor) hide the app header, and a run
  // URL keeps matching them after the run resolves to a 404. Announce the
  // not-found screen so the shell can bring its chrome back.
  useEffect(() => {
    showNotFound();
    return hideNotFound;
  }, [showNotFound, hideNotFound]);

  return (
    <div
      className="relative flex w-full items-center justify-center bg-background px-6"
      style={{ height: "calc(100vh - 7.5rem)" }}
    >
      <div className="wios-surface flex max-w-md flex-col items-center gap-5 p-8 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl border border-border/80 bg-slate-elevation2">
          <BrandMark className="size-9" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">
            Error 404
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Route not found
          </h1>
          <p className="text-sm text-muted-foreground">
            The requested WebIntentOS task, workflow, or page could not be
            located.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/discover">Return to Overview</Link>
        </Button>
      </div>
    </div>
  );
}

export { Status404 };
