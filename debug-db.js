const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany();
  console.log('--- ALL USERS ---');
  console.log(JSON.stringify(users, null, 2));
  
  const members = await prisma.projectMember.findMany({
    include: { user: true, project: true }
  });
  console.log('--- ALL MEMBERS ---');
  console.log(JSON.stringify(members, null, 2));
}

main()
  .catch(e => console.error(e))
  .finally(async () => await prisma.$disconnect());
