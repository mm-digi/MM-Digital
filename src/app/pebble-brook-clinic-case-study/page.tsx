import JsonLd from "@/components/JsonLd";
import WpHtml from "@/components/WpHtml";
import { breadcrumbNode, pageMetadata, webPageNode } from "@/lib/seo";
import { readWpPage } from "@/lib/wp";
import { withMoreWork } from "@/lib/more-work";
import type { Metadata } from "next";
import CaseStudyStats from "@/components/CaseStudyStats";

const title = "Pebble Brook Clinic Case Study";
const description =
  "How MM Digital rebuilt Pebble Brook Clinic from the ground up: a restructured CRM, a new online booking system and a complete marketing overhaul.";
const path = "/pebble-brook-clinic-case-study/";

export const metadata: Metadata = pageMetadata(title, description, path);

export default function PebbleBrookCaseStudyPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({ name: `${title} | MM Digital`, path, description }),
            breadcrumbNode([
              { name: "Home", path: "/" },
              { name: "Our Work", path: "/our-work/" },
              { name: "Pebble Brook Clinic", path },
            ]),
          ],
        }}
      />
      <WpHtml html={withMoreWork(readWpPage("pebble-brook-clinic-case-study") || "", "pebble-brook-clinic-case-study")} />
      <CaseStudyStats />
    </>
  );
}
