export const strings = {
  en: {
    join_title: "Join the community.\nSee the world together.",
    join_subtitle:
      "Connect with trusted volunteers for everyday visual support.",
    need_assist: "I need visual assistance",
    volunteer: "I'd like to volunteer",
    need_assist_title: "I need visual assistance",
    need_assist_desc: "Call a company or volunteer",
    volunteer_title: "I'd like to volunteer",
    volunteer_desc: "Share your eyesight",
    blind_label: "Blind",
    volunteers_label: "Volunteers",
    impact_text: "Every connection builds trust and independence.",
    news_title: "News and stories",
    news_desc: "Would you like to receive occasional updates?",
    news_b1: "New features",
    news_b2: "Community calls",
    news_b3: "News and events",
    news_b4: "Podcasts and stories",
    yes_notify: "Yes, notify me",
    not_now: "Not now",
    welcome: (name = "Friend") => `Welcome ${name}!`,
    welcome_desc:
      "Get live, human support any time. Helpers see your back camera and describe surroundings.",
    welcome_vol_title: "Volunteer",
    welcome_vol_desc: "Daily tasks, help around the house, and more.",
    welcome_spec_title: "Specialized Help",
    welcome_spec_desc: "Tech support, personal health and customer support.",
    get_started: "Get started",
    get_support_title: "Get Live Video Support",
    call_helper: "Call a trusted assistant",
    browse_special: "Browse specialized help",
    virtual_volunteer: "Virtual Volunteer beta",
    allow_title:
      "To make video calls, please allow access to your microphone and camera",
    allow_btn: "Allow & continue",
    end_call: "End",
    thanks: "Thanks for your call!",
    rate_prompt:
      "Please tell us if you had any problems during this call, be it either personal or technical",
    problems: "Problems",
    good: "Good",
  },
} as const;
export type LangKey = keyof typeof strings;
export const t = (
  k: keyof (typeof strings)["en"],
  lang: LangKey = "en",
  ...args: any[]
) => {
  const v = strings[lang][k] as any;
  return typeof v === "function" ? v(...args) : v;
};
