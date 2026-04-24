const { PrismaClient } = require('./backend/node_modules/@prisma/client');
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: "postgresql://nnext:Tailtag2021@tailtag2026.pg.polardb.rds.aliyuncs.com:5432/nnext?sslmode=disable"
    }
  }
});

async function main() {
  const publishedArticles = await prisma.newsfeed.count({ where: { status: 'published', article_type: 'ARTICLE' } });
  console.log(`Published Articles: ${publishedArticles}`);
  const anyArticles = await prisma.newsfeed.count({ where: { article_type: 'ARTICLE' } });
  console.log(`Any Articles: ${anyArticles}`);
  const statuses = await prisma.newsfeed.groupBy({ by: ['status'], _count: true });
  console.log(`Statuses:`, statuses);
  const articleTypes = await prisma.newsfeed.groupBy({ by: ['article_type'], _count: true });
  console.log(`Article Types:`, articleTypes);
  await prisma.$disconnect();
}
main();
