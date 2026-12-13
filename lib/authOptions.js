import dns from "node:dns";
import GoogleProvider from "next-auth/providers/google";

// The VPS's IPv6 range gets 403 from googleapis.com (JWKS fetch during the
// OAuth callback), so resolve hostnames to IPv4 first.
dns.setDefaultResultOrder("ipv4first");

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,

};
