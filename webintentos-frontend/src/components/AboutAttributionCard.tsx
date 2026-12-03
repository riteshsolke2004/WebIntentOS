import { ExternalLinkIcon, InfoCircledIcon } from "@radix-ui/react-icons";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BrandMark } from "@/components/BrandMark";
import { GITHUB_REPO_URL } from "@/util/externalLinks";

const AGPL_LICENSE_URL = "https://www.gnu.org/licenses/agpl-3.0.html";

function AboutAttributionCard() {
  return (
    <Card id="about" className="scroll-mt-8">
      <CardHeader className="border-b">
        <div className="flex items-center gap-3">
          <BrandMark className="size-9" />
          <div>
            <CardTitle className="text-lg">
              About WebIntentOS &amp; Open-Source Attribution
            </CardTitle>
            <CardDescription>
              Your intent. Executed by AI. — Transparent upstream credits and
              licensing.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-6 text-sm leading-relaxed text-muted-foreground">
        <div className="flex items-start gap-3 rounded-lg border border-border/80 bg-slate-elevation1 p-4">
          <InfoCircledIcon className="mt-0.5 size-4 shrink-0 text-brand" />
          <div className="space-y-2 text-foreground">
            <p className="font-medium">
              WebIntentOS is a customized AI browser automation platform built as
              a modified fork of{" "}
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand underline underline-offset-4 hover:opacity-80"
              >
                Skyvern
                <ExternalLinkIcon className="size-3.5" />
              </a>
              .
            </p>
            <p className="text-xs text-muted-foreground">
              The underlying Playwright browser automation engine, FastAPI/Forge
              execution runtime, task schemas, and workflow orchestration are
              derived from the upstream Skyvern open-source project (Skyvern
              AI). WebIntentOS adds a redesigned dark-first product interface,
              execution telemetry presentation, Intent Preview, and Execution
              Verification.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border/70 bg-slate-elevation1 p-3.5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              License
            </p>
            <p className="mt-1 font-medium text-foreground">
              GNU Affero General Public License v3.0 (AGPL-3.0)
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Provided without warranty to the extent permitted by applicable
              law. Licensees may convey modified versions under AGPL-3.0.
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-slate-elevation1 p-3.5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Upstream Source &amp; Legal Notices
            </p>
            <div className="mt-2 flex flex-col gap-1.5 text-xs">
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-foreground hover:text-brand"
              >
                Original Repository: github.com/skyvern-ai/skyvern
                <ExternalLinkIcon className="size-3" />
              </a>
              <a
                href={AGPL_LICENSE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-foreground hover:text-brand"
              >
                View AGPL-3.0 License Text
                <ExternalLinkIcon className="size-3" />
              </a>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export { AboutAttributionCard };
