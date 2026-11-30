import Superapp from "./superapp";
import { configured } from "@/lib/server";
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <Superapp
      configured={configured()}
      mapsReady={Boolean(
        process.env.MAPBOX_SERVER_TOKEN &&
        process.env.NEXT_PUBLIC_MAPBOX_TOKEN &&
        process.env.SERVICE_BBOX,
      )}
    />
  );
}
