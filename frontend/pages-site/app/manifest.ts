import type { MetadataRoute } from "next";

import mainManifest from "@/app/manifest";
import { basePath } from "../base-path";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const main = mainManifest();
  return {
    ...main,
    id: `${basePath}/`,
    start_url: `${basePath}/app/`,
    scope: `${basePath}/`,
    icons: main.icons?.map((icon) => ({ ...icon, src: `${basePath}${icon.src}` })),
  };
}
