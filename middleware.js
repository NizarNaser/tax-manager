import { withAuth } from "next-auth/middleware";

// Page-level guard. API routes check the session, company membership and role
// themselves (lib/api/context.js), so this is only a convenience redirect.
export default withAuth({
  callbacks: { authorized: ({ token }) => !!token },
  pages: { signIn: "/" },
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/invoices/:path*",
    "/bookings/:path*",
    "/customers/:path*",
    "/reports/:path*",
    "/settings/:path*",
    "/onboarding/:path*",
    "/print/:path*",
  ],
};
