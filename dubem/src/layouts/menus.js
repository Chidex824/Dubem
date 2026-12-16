// [route, icon, label]
export const MENUS = {
  seeker: {
    badge: ["info", "Seeker"],
    items: [
      ["/account/applications", "list", "My applications"],
      ["/account/alerts", "bell", "Alerts"],
      ["/account/saved-jobs", "bookmark", "Saved jobs"],
      ["/account/cv", "upload", "CV"],
      ["/account/profile", "user", "Profile"],
    ],
  },
  org: {
    badge: ["ok", "Verified organization"],
    items: [
      ["/organization/listings", "list", "My listings and applications"],
      ["/organization/listings#post-form", "plus", "Post an opportunity"],
      ["/organization/analytics", "chart", "Analytics"],
      ["/organization/profile", "user", "Profile"],
    ],
  },
  admin: {
    badge: ["info", "Admin"],
    items: [
      ["/admin", "shield", "Analytics and moderation"],
    ],
  },
};