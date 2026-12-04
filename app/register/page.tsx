import AuthPage from "@/components/AuthPage";

export default async function RegisterPage({
  searchParams,
}: PageProps<"/register">) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
  }
  return <AuthPage mode="register" locationSearch={query.toString()} />;
}
