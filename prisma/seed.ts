import "dotenv/config";
import { copyFileSync } from "fs";
import { randomUUID } from "crypto";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { UPLOADS_DIR, deleteUpload } from "../lib/uploads";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Read-only source of the real outfit photos. Copies land in UPLOADS_DIR;
// the originals in prisma/seed-photos/ are never modified or deleted.
const SEED_PHOTOS_DIR = path.resolve(process.cwd(), "prisma", "seed-photos");

function at(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

// Copies a seed photo into UPLOADS_DIR under a fresh uuid.jpg name that
// passes the strict name check in lib/uploads.ts.
function copySeedPhoto(sourceFile: string): string {
  const fileName = `${randomUUID()}.jpg`;
  copyFileSync(
    path.join(SEED_PHOTOS_DIR, sourceFile),
    path.join(UPLOADS_DIR, fileName),
  );
  return fileName;
}

async function main() {
  // Delete the photo files of any items from a previous seed before clearing
  // the tables, so re-running never leaves stale copies in UPLOADS_DIR.
  const previousItems = await prisma.item.findMany({
    select: { photoFileName: true },
  });
  for (const item of previousItems) {
    if (item.photoFileName) {
      await deleteUpload(item.photoFileName);
    }
  }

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
        name: "Teal bandhani kurta set",
        category: "OUTFIT",
        color: "Teal",
        cost: "85.00",
        photoFileName: copySeedPhoto("teal-kurta-set.jpg"),
      },
    }),
    prisma.item.create({
      data: {
        name: "Green silk saree",
        category: "OUTFIT",
        color: "Green",
        cost: "180.00",
        photoFileName: copySeedPhoto("green-silk-saree.jpg"),
      },
    }),
    prisma.item.create({
      data: {
        name: "Plum printed kurta set",
        category: "OUTFIT",
        color: "Plum",
        cost: "60.00",
        photoFileName: copySeedPhoto("plum-kurta-set.jpg"),
      },
    }),
    prisma.item.create({
      data: {
        name: "Pink paisley co-ord set",
        category: "OUTFIT",
        color: "Pink",
        cost: "70.00",
        photoFileName: copySeedPhoto("pink-paisley-set.jpg"),
      },
    }),
    prisma.item.create({
      data: {
        name: "Magenta gota kurta",
        category: "OUTFIT",
        color: "Magenta",
        cost: "55.00",
        photoFileName: copySeedPhoto("magenta-kurta.jpg"),
      },
    }),
    prisma.item.create({
      data: {
        name: "Blue block-print halter top",
        category: "OUTFIT",
        color: "Blue",
        cost: "35.00",
        photoFileName: copySeedPhoto("blue-print-top.jpg"),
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
    tealKurta,
    greenSaree,
    // plumKurta and champagneHeels are deliberately left unlinked.
    ,
    pinkPaisley,
    magentaKurta,
    blueHalter,
    kundanJhumkas,
    goldJuttis,
    pinkPotli,
    mirrorDupatta,
  ] = items;

  await prisma.eventItem.createMany({
    data: [
      // The green saree is the outfit at both weddings — repeat warning demo.
      { eventId: pCeremony, itemId: greenSaree.id },
      { eventId: mReception, itemId: greenSaree.id },
      { eventId: pMehndi, itemId: blueHalter.id },
      { eventId: pSangeet, itemId: pinkPaisley.id },
      { eventId: mHaldi, itemId: magentaKurta.id },
      { eventId: mSangeet, itemId: tealKurta.id },
      // Accessories, some shared across events and weddings.
      { eventId: pMehndi, itemId: goldJuttis.id },
      { eventId: mHaldi, itemId: goldJuttis.id },
      { eventId: pMehndi, itemId: mirrorDupatta.id },
      { eventId: pSangeet, itemId: kundanJhumkas.id },
      { eventId: mReception, itemId: kundanJhumkas.id },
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
