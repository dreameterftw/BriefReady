export interface Sample {
  id: string;
  label: string;
  text: string;
  /** A plausible client reply, for demoing the reply loop. */
  reply: string;
}

/** Realistic, invented requests (no real people or businesses). */
export const SAMPLES: Sample[] = [
  {
    id: 'bakery',
    label: 'Bakery website',
    text: `Hi! I run a small home bakery in Pune and I need a website for it. Something modern and clean, nothing too fancy. It should have 5 pages, a contact form and a WhatsApp button so people can order. No login needed. Maybe a blog later.

I will provide the photos and the menu. Budget is around 15k. We have a Holi sale coming so I need it by 15 March 2027 at the latest. Please keep it user-friendly, a lot of my customers are older.`,
    reply: `Thanks for the questions! The budget is ₹18,000 fixed. The project is done when the site is live on my domain and I have approved it. 2 rounds of revisions is fine. I already have a domain from GoDaddy. Oh, and can you also add online payments?`,
  },
  {
    id: 'gym-app',
    label: 'Gym app (Hinglish)',
    text: `Hello bhai, mujhe apne gym ke liye ek app banwana hai. Android and iOS dono chahiye. Members ko workout plan aur diet dikhna chahiye, plus payments bhi app se ho jaye. Design acha sa hona chahiye, kuch premium type.

Budget 2-3 lakh ke beech hai. Jitna jaldi ho sake launch karna hai, next month ideally. Baaki features dekh lenge baad mein.`,
    reply: `Budget 2.5 lakh fixed hai. Launch 15 February 2027 tak chahiye. Users ka login phone number se hoga. Ek admin panel bhi chahiye trainers ke liye.`,
  },
  {
    id: 'logo',
    label: 'Logo for a cafe',
    text: `Hey, we're opening a coffee shop called Third Shift next spring and need a logo. We want something unique but simple, maybe a few options to choose from. We'll need it for signage, cups and Instagram, so final files in PNG and SVG please. Can you share a quote and turnaround? Hoping to wrap up quickly as the printer is waiting on us.`,
    reply: `Great questions. We'd like 3 concepts and 2 rounds of revisions. We need the final files by 10 January 2027. Our budget is $400. Could you also design a matching menu card?`,
  },
];
