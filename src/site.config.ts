export const siteLink = {
  name: 'Joshua Chen Blog',
  desc: 'AI Agent & Full-Stack Developer',
  link: 'https://blog.joshua2008.top/',
  avatar: 'https://blog.joshua2008.top/images/avatar.webp'
} as const

export const siteConfig = {
  title: 'Joshua Chen',
  siteTitle: 'Joshua Chen Blog',
  author: 'Joshua Chen',
  role: 'AI Agent & Full-Stack Developer',
  location: '中国 天津 / 杭州',
  description: '记录 AI Agent、LLM 原理、全栈工程实践与日常思考的个人技术博客。',
  motto: '想努力追赶自己所憧憬的人',
  siteUrl: 'https://blog.joshua2008.top',
  githubUsername: 'JoshuaChen2008',
  githubUrl: 'https://github.com/JoshuaChen2008',
  repoUrl: 'https://github.com/JoshuaChen2008/joshua-blog',
  favicon: '/favicon/favicon.ico',
  socialCard: '/images/social-card.png',
  avatarPublicPath: '/images/avatar.webp',
  pageSize: 10,
  nav: [
    { title: 'Blog', href: '/blog' },
    { title: 'Diary', href: '/diary' },
    { title: 'Note', href: '/note' },
    { title: 'Projects', href: '/projects' },
    { title: 'Links', href: '/links' },
    { title: 'About', href: '/about' }
  ],
  waline: {
    serverUrl: import.meta.env.PUBLIC_WALINE_SERVER_URL?.trim() ?? '',
    emoji: ['bmoji', 'weibo']
  },
  links: {
    logbook: [
      { date: '2025-03-16', content: 'Is there a leakage?' },
      { date: '2025-03-16', content: 'A leakage of what?' },
      { date: '2025-03-16', content: 'I have a full seat of water, like, full of water!' },
      { date: '2025-03-16', content: 'Must be the water.' },
      { date: '2025-03-16', content: "Let's add that to the words of wisdom." }
    ],
    editUrl: 'https://github.com/JoshuaChen2008/joshua-blog/blob/main/public/links.json'
  },
  terms: [
    { title: 'Privacy Policy', href: '/terms/privacy-policy' },
    { title: 'Terms and Conditions', href: '/terms/terms-and-conditions' },
    { title: 'Copyright', href: '/terms/copyright' },
    { title: 'Disclaimer', href: '/terms/disclaimer' }
  ]
} as const

export default siteConfig
