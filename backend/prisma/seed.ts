import { BodyType, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const models = [
  ['Toyota', 'Corolla'],
  ['Honda', 'Civic'],
  ['Ford', 'Focus'],
  ['BMW', '3 Series'],
  ['Audi', 'A4'],
  ['Kia', 'Sportage'],
  ['Hyundai', 'Tucson'],
  ['Mazda', 'CX-5'],
];
const colors = ['Black', 'White', 'Silver', 'Red', 'Blue', 'Gray'];
const bodyTypes = Object.values(BodyType);

async function main() {
  // Fixed identifiers and values make fresh databases comparable.
  // Re-running preserves edits and user-created records; it never clears a DB.
  for (let index = 0; index < 120; index++) {
    const [brand, model] = models[index % models.length];
    const id = `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;
    await prisma.car.upsert({
      where: { id },
      update: {},
      create: {
        id,
        brand,
        model,
        year: 2010 + (index % 15),
        price: 8000 + index * 417,
        mileage: index * 1387,
        color: colors[index % colors.length],
        bodyType: bodyTypes[index % bodyTypes.length],
        createdAt: new Date(Date.UTC(2025, 0, 1, 0, index)),
      },
    });
    if (index < 12) {
      const taskId = `20000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;
      await prisma.preparationTask.upsert({
        where: { id: taskId },
        update: {},
        create: {
          id: taskId,
          carId: id,
          title: index % 2 ? 'Take photos' : 'Check documents',
          status: index % 3 ? 'OPEN' : 'DONE',
        },
      });
    }
  }
  console.log(
    'Ensured 120 example cars and 12 preparation tasks. Existing data preserved.',
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
