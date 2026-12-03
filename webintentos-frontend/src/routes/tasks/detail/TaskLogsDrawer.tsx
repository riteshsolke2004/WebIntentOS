import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, FileTextIcon } from "@radix-ui/react-icons";

import { getClient } from "@/api/AxiosClient";
import {
  ArtifactApiResponse,
  ArtifactType,
  StepApiResponse,
} from "@/api/types";
import { useCredentialGetter } from "@/hooks/useCredentialGetter";
import { apiPathPrefix } from "@/util/env";
import { cn } from "@/util/utils";
import { Artifact } from "./Artifact";

type Props = {
  step?: StepApiResponse;
  runBasePath?: string;
};

function TaskLogsDrawer({ step, runBasePath }: Props) {
  const [open, setOpen] = useState(false);
  const credentialGetter = useCredentialGetter();

  const { data: artifacts = [], isFetching } = useQuery<
    Array<ArtifactApiResponse>
  >({
    queryKey: ["step", step?.step_id, "artifacts"],
    queryFn: async () => {
      const client = await getClient(credentialGetter);
      return client
        .get(`${apiPathPrefix}/step/${step?.step_id}/artifacts`)
        .then((response) => response.data);
    },
    enabled: Boolean(open && step?.step_id),
  });

  if (!step) {
    return null;
  }

  const logArtifacts = artifacts.filter(
    (artifact) =>
      artifact.artifact_type === ArtifactType.SkyvernLog ||
      artifact.artifact_type === ArtifactType.SkyvernLogRaw,
  );
  const parsedResponses = artifacts.filter(
    (artifact) => artifact.artifact_type === ArtifactType.LLMResponseParsed,
  );

  return (
    <div className="wios-surface overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-medium text-foreground transition-colors hover:bg-slate-elevation2"
      >
        <span className="inline-flex items-center gap-2">
          <FileTextIcon className="size-3.5 text-brand" />
          <span>
            Task Logs &amp; Step Telemetry (Step {step.order + 1})
          </span>
        </span>
        <span className="inline-flex items-center gap-3 text-muted-foreground">
          {runBasePath ? (
            <Link
              to={`${runBasePath}/diagnostics?step_id=${step.step_id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-brand hover:underline"
            >
              Full Diagnostics
            </Link>
          ) : null}
          <ChevronDownIcon
            className={cn("size-4 transition-transform", {
              "rotate-180": open,
            })}
          />
        </span>
      </button>
      {open ? (
        <div className="space-y-3 border-t border-border/70 p-4 text-xs">
          {step.output?.errors && step.output.errors.length > 0 ? (
            <div className="rounded-md border border-rose-500/30 bg-rose-500/5 p-3">
              <p className="mb-1 font-semibold text-rose-400">Step Errors</p>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-foreground">
                {JSON.stringify(step.output.errors, null, 2)}
              </pre>
            </div>
          ) : null}
          {isFetching ? (
            <p className="text-muted-foreground">Loading step logs...</p>
          ) : logArtifacts.length > 0 ? (
            <Artifact type="text" artifacts={logArtifacts} />
          ) : parsedResponses.length > 0 ? (
            <div className="space-y-1.5">
              <p className="font-medium text-muted-foreground">
                Planned AI Actions (Parsed Response)
              </p>
              <Artifact type="json" artifacts={parsedResponses} />
            </div>
          ) : (
            <p className="text-muted-foreground">
              No execution log artifact was emitted for this step. Use Full
              Diagnostics to inspect prompts, screenshots, and DOM trees.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export { TaskLogsDrawer };
