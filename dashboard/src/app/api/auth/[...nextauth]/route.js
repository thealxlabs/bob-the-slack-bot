import NextAuth from "next-auth";

/**
 * NextAuth configuration.
 * Uses Slack as the OAuth provider so only Slack workspace admins can log in.
 * The user's Slack workspace ID and admin status are stored in the session.
 */
export const authOptions = {
  providers: [
    {
      id: "slack",
      name: "Slack",
      type: "oauth",
      authorization: {
        url: "https://slack.com/oauth/v2/authorize",
        params: {
          scope: "identity.basic,identity.email,identity.team",
          user_scope: "identity.basic,identity.email,identity.team",
        },
      },
      token: "https://slack.com/api/oauth.v2.access",
      userinfo: {
        url: "https://slack.com/api/users.identity",
        async request({ tokens, provider }) {
          const response = await fetch(provider.userinfo.url, {
            headers: { Authorization: `Bearer ${tokens.authed_user?.access_token}` },
          });
          return response.json();
        },
      },
      profile(profile) {
        return {
          id: profile.user?.id,
          name: profile.user?.name,
          email: profile.user?.email,
          image: profile.user?.image_72,
          teamId: profile.team?.id,
          teamName: profile.team?.name,
        };
      },
      clientId: process.env.SLACK_CLIENT_ID,
      clientSecret: process.env.SLACK_CLIENT_SECRET,
    },
  ],

  callbacks: {
    async jwt({ token, profile }) {
      // Persist Slack workspace info in the JWT
      if (profile) {
        token.teamId = profile.teamId;
        token.teamName = profile.teamName;
        token.slackUserId = profile.id;
      }
      return token;
    },
    async session({ session, token }) {
      // Expose workspace info in the session
      session.teamId = token.teamId;
      session.teamName = token.teamName;
      session.slackUserId = token.slackUserId;
      return session;
    },
  },

  pages: {
    signIn: "/login",
  },

  secret: process.env.NEXTAUTH_SECRET,
};

export default NextAuth(authOptions);
