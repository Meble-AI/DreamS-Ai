import Stripe from "stripe";

function cleanEnvironmentValue(
  value: string | undefined
): string {

  return String(
    value || ""
  )
    .trim()
    .replace(
      /^["']|["']$/g,
      ""
    );
}

function normalizeSupabaseUrl(
  value: string | undefined
): string {

  const rawValue =
    cleanEnvironmentValue(
      value
    );

  if (!rawValue) {

    return "";
  }

  try {

    const parsedUrl =
      new URL(
        rawValue
      );

    return parsedUrl.origin;

  } catch {

    return rawValue
      .replace(
        /\/(rest|auth|storage)\/v1.*$/i,
        ""
      )
      .replace(
        /\/+$/,
        ""
      );
  }
}

export function getServerClients() {

  const stripeSecretKey =
    cleanEnvironmentValue(
      process.env.STRIPE_SECRET_KEY
    );

  const supabaseUrl =
    normalizeSupabaseUrl(
      process.env.NEXT_PUBLIC_SUPABASE_URL
    );

  const supabaseAnonKey =
    cleanEnvironmentValue(
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

  if (!stripeSecretKey) {
    throw new Error(
      "Brak STRIPE_SECRET_KEY w zmiennych środowiskowych."
    );
  }

  if (
    !supabaseUrl ||
    !supabaseAnonKey
  ) {
    throw new Error(
      "Brak NEXT_PUBLIC_SUPABASE_URL lub NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  return {
    stripe:
      new Stripe(
        stripeSecretKey
      ),

    supabaseUrl,
    supabaseAnonKey,
  };
}

