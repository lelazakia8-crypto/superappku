import { ListOrdered, Store, Utensils } from "lucide-react";
import { photoUrl } from "@/lib/browser";
const demoPhotos: Record<string, string> = {
  "Nasi Daun Padalarang": "top-left",
  "Kedai Sore Jatimekar": "bottom-left",
  "Nasi Tutug Oncom": "top-left",
  "Ayam Bakar Sambal": "top-right",
  "Es Kopi Gula Aren": "bottom-left",
  "Pisang Bakar Keju": "bottom-right",
};
export function Photo({
  path,
  name,
  resto = false,
  demo = false,
}: {
  path: string | null;
  name: string;
  resto?: boolean;
  demo?: boolean;
}) {
  const url = photoUrl(path);
  const sample = demo ? demoPhotos[name] : undefined;
  if (!url && sample)
    return (
      <div
        className={
          "catalog-photo demo-photo " + sample + (resto ? " resto-photo" : "")
        }
        role="img"
        aria-label={"Foto ilustrasi " + name}
      />
    );
  return url ? (
    <img className="catalog-photo" src={url} alt={name} loading="lazy" />
  ) : (
    <div
      className={"photo-placeholder " + (resto ? "resto-photo" : "")}
      aria-hidden="true"
    >
      {resto ? <Store size={34} /> : <Utensils size={25} />}
    </div>
  );
}
export function Empty({
  icon,
  text,
}: {
  icon: "orders" | "food";
  text: string;
}) {
  return (
    <div className="empty">
      {icon === "orders" ? <ListOrdered size={30} /> : <Utensils size={30} />}
      <p>{text}</p>
    </div>
  );
}
