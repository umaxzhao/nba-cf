const { PrismaClient } = require('./backend/node_modules/@prisma/client');
const prisma = new PrismaClient({
  datasources: { db: { url: "postgresql://nnext:Tailtag2021@tailtag2026.pg.polardb.rds.aliyuncs.com:5432/nnext?sslmode=disable" } }
});

async function run() {
  console.time('getArticles');
  await prisma.newsfeed.findMany({ where: { status: 'published', article_type: 'ARTICLE' }, orderBy: { time: 'desc' }, take: 20 });
  console.timeEnd('getArticles');

  console.time('getImages');
  await prisma.newsfeed.findMany({ where: { status: 'published', imageUrl: { not: null } }, orderBy: { time: 'desc' }, take: 20 });
  console.timeEnd('getImages');

  console.time('getVideos');
  await prisma.newsfeed.findMany({ where: { status: 'published', videoUrl: { not: null } }, orderBy: { time: 'desc' }, take: 20 });
  console.timeEnd('getVideos');

  console.time('getGameData');
  await prisma.dataGame.findMany({ where: { game_status_id: 3 }, orderBy: { game_date: 'desc' }, take: 20 });
  console.timeEnd('getGameData');
  
  await prisma.$disconnect();
}
run();
