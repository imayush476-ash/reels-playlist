import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.upsert({
    where: { email: "demo@reelsplaylist.app" },
    update: {},
    create: {
      name: "Demo Creator",
      email: "demo@reelsplaylist.app",
      emailVerified: true,
    },
  });

  const playlist = await prisma.playlist.upsert({
    where: { userId_trackingTag: { userId: user.id, trackingTag: "demo-recipes" } },
    update: {},
    create: {
      userId: user.id,
      name: "Quick Recipes",
      description: "30-second recipes for busy weeknights.",
      trackingTag: "demo-recipes",
      autoUploadEnabled: true,
      videos: {
        create: [
          {
            title: "5-Minute Garlic Noodles",
            description: "Pantry staples, one pan, five minutes.",
            platform: "YOUTUBE",
            url: "https://youtube.com/shorts/demo1",
            publishedAt: new Date("2026-06-01"),
            position: 0,
          },
          {
            title: "Crispy Smashed Potatoes",
            description: "Crunchy outside, fluffy inside.",
            platform: "INSTAGRAM",
            url: "https://instagram.com/reel/demo2",
            publishedAt: new Date("2026-06-10"),
            position: 1,
          },
        ],
      },
    },
  });

  console.log({ user: user.email, playlist: playlist.name });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
