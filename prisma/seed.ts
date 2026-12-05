import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

function at(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

async function main() {
  // Clear in FK-safe order so re-running never duplicates data.
  await prisma.eventItem.deleteMany();
  await prisma.event.deleteMany();
  await prisma.wedding.deleteMany();
  await prisma.item.deleteMany();

  // Two weddings that share the "college friends" circle.
  const priyaArjun = await prisma.wedding.create({
    data: {
      coupleNames: "Priya & Arjun",
      city: "San Jose",
      circle: "college friends",
      startDate: at("2026-06-12"),
      endDate: at("2026-06-15"),
      notes: "Long weekend in the South Bay.",
      events: {
        create: [
          {
            name: "Mehndi",
            date: at("2026-06-12"),
            startTime: "16:00",
            dressCode: "Bright colors, florals",
          },
          {
            name: "Sangeet",
            date: at("2026-06-13"),
            startTime: "18:30",
            dressCode: "Cocktail glam",
          },
          {
            name: "Wedding Ceremony",
            date: at("2026-06-14"),
            startTime: "10:00",
            dressCode: "Traditional",
          },
        ],
      },
    },
    include: { events: true },
  });

  const meeraRohan = await prisma.wedding.create({
    data: {
      coupleNames: "Meera & Rohan",
      city: "Austin",
      circle: "college friends",
      startDate: at("2027-01-22"),
      endDate: at("2027-01-25"),
      notes: "Winter wedding, indoors mostly.",
      events: {
        create: [
          {
            name: "Haldi",
            date: at("2027-01-22"),
            startTime: "11:00",
            dressCode: "Wear yellow, nothing you love",
          },
          {
            name: "Sangeet",
            date: at("2027-01-23"),
            startTime: "19:00",
            dressCode: "Sequins encouraged",
          },
          {
            name: "Reception",
            date: at("2027-01-24"),
            startTime: "18:00",
            dressCode: "Black tie",
          },
        ],
      },
    },
    include: { events: true },
  });

  const eventBy = (wedding: typeof priyaArjun | typeof meeraRohan, name: string) => {
    const event = wedding.events.find((e) => e.name === name);
    if (!event) throw new Error(`Event "${name}" not found`);
    return event.id;
  };

  const pMehndi = eventBy(priyaArjun, "Mehndi");
  const pSangeet = eventBy(priyaArjun, "Sangeet");
  const pCeremony = eventBy(priyaArjun, "Wedding Ceremony");
  const mHaldi = eventBy(meeraRohan, "Haldi");
  const mSangeet = eventBy(meeraRohan, "Sangeet");
  const mReception = eventBy(meeraRohan, "Reception");

  const items = await Promise.all([
    prisma.item.create({
      data: {
        name: "Maroon velvet lehenga",
        category: "OUTFIT",
        color: "Deep maroon",
        cost: "420.00",
        notes: "Heavy but worth it. Fits with the bindi set.",
      },
    }),
    prisma.item.create({
      data: {
        name: "Ivory anarkali",
        category: "OUTFIT",
        color: "Ivory with gold trim",
        cost: "260.00",
      },
    }),
    prisma.item.create({
      data: {
        name: "Emerald sharara set",
        category: "OUTFIT",
        color: "Emerald green",
        cost: "310.00",
      },
    }),
    prisma.item.create({
      data: {
        name: "Kundan jhumkas",
        category: "JEWELRY",
        color: "Gold",
        cost: "75.00",
      },
    }),
    prisma.item.create({
      data: {
        name: "Gold embellished juttis",
        category: "SHOES",
        color: "Gold",
        cost: "60.00",
        notes: "Blister-free after the second wear.",
      },
    }),
    prisma.item.create({
      data: {
        name: "Pink potli bag",
        category: "BAG",
        color: "Blush pink",
        cost: "45.00",
      },
    }),
    prisma.item.create({
      data: {
        name: "Mirror-work dupatta",
        category: "DUPATTA",
        color: "Multicolor",
        cost: "38.00",
      },
    }),
    prisma.item.create({
      data: {
        name: "Champagne satin heels",
        category: "SHOES",
        color: "Champagne",
        cost: "85.00",
        notes: "Never worn — waiting for the right event.",
      },
    }),
  ]);

  const [
    maroonLehenga,
    ivoryAnarkali,
    emeraldSharara,
    kundanJhumkas,
    goldJuttis,
    pinkPotli,
    mirrorDupatta,
  ] = items;

  await prisma.eventItem.createMany({
    data: [
      // The maroon lehenga is the outfit at both weddings — repeat warning demo.
      { eventId: pCeremony, itemId: maroonLehenga.id },
      { eventId: mReception, itemId: maroonLehenga.id },
      { eventId: pSangeet, itemId: ivoryAnarkali.id },
      { eventId: mSangeet, itemId: emeraldSharara.id },
      // Accessories, some shared across events and weddings.
      { eventId: pSangeet, itemId: kundanJhumkas.id },
      { eventId: pCeremony, itemId: kundanJhumkas.id },
      { eventId: mReception, itemId: kundanJhumkas.id },
      { eventId: pMehndi, itemId: goldJuttis.id },
      { eventId: mHaldi, itemId: goldJuttis.id },
      { eventId: pMehndi, itemId: mirrorDupatta.id },
      { eventId: mReception, itemId: pinkPotli.id },
    ],
  });

  const counts = {
    weddings: await prisma.wedding.count(),
    events: await prisma.event.count(),
    items: await prisma.item.count(),
    eventItems: await prisma.eventItem.count(),
  };
  console.log("Seed complete:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
