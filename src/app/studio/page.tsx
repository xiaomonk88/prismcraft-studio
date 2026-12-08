import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server/auth";
import { ImageStudio } from "@/components/ImageStudio";

export default async function StudioPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return <ImageStudio />;
}
