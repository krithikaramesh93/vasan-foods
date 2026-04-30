import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

async function main() {
  // Settings (singleton)
  const restaurantName = process.env.NEXT_PUBLIC_RESTAURANT_NAME ?? "Family Kitchen";
  await prisma.setting.upsert({
    where: { key: "singleton" },
    create: { key: "singleton", restaurantName, contactPhone: "9999900000" },
    update: { restaurantName },
  });

  // Bootstrap admin + delivery users (login via OTP using these phone numbers).
  const adminPhone = process.env.SEED_ADMIN_PHONE ?? "9999900001";
  const deliveryPhone = process.env.SEED_DELIVERY_PHONE ?? "9999900002";

  await prisma.user.upsert({
    where: { phone: adminPhone },
    create: { phone: adminPhone, name: "Owner", role: "ADMIN" },
    update: { role: "ADMIN" },
  });
  await prisma.user.upsert({
    where: { phone: deliveryPhone },
    create: { phone: deliveryPhone, name: "Delivery", role: "DELIVERY" },
    update: { role: "DELIVERY" },
  });

  // Today's menu — published, with a few sample items so the storefront isn't empty.
  const today = startOfToday();
  const menuDay = await prisma.menuDay.upsert({
    where: { date: today },
    create: { date: today, published: true, note: "Welcome! Today's home-cooked menu." },
    update: { published: true },
  });

  // Wipe + reseed today's items so re-running stays idempotent.
  await prisma.menuItem.deleteMany({ where: { menuDayId: menuDay.id } });
  await prisma.menuItem.createMany({
    data: [
      { menuDayId: menuDay.id, name: "Veg Thali",        description: "Dal, sabzi, 3 rotis, rice, salad, sweet", priceMinor: 18000, category: "Mains",  emoji: "🍛", position: 1 },
      { menuDayId: menuDay.id, name: "Chicken Biryani",  description: "Hyderabadi style, with raita and salan",   priceMinor: 24000, category: "Mains",  emoji: "🍗", position: 2, stockLeft: 20 },
      { menuDayId: menuDay.id, name: "Paneer Butter Masala", description: "With 3 butter rotis",                  priceMinor: 22000, category: "Mains",  emoji: "🧀", position: 3 },
      { menuDayId: menuDay.id, name: "Masala Dosa",      description: "Crisp dosa with potato masala, chutneys",  priceMinor: 12000, category: "Mains",  emoji: "🥞", position: 4 },
      { menuDayId: menuDay.id, name: "Samosa (2 pcs)",   description: "Fried, with mint and tamarind chutney",    priceMinor: 5000,  category: "Sides",  emoji: "🥟", position: 5 },
      { menuDayId: menuDay.id, name: "Gulab Jamun (2)",  description: "Warm, in cardamom syrup",                  priceMinor: 6000,  category: "Sweets", emoji: "🍮", position: 6 },
      { menuDayId: menuDay.id, name: "Masala Chai",      description: "Strong, ginger-cardamom",                  priceMinor: 3000,  category: "Drinks", emoji: "🍵", position: 7 },
      { menuDayId: menuDay.id, name: "Fresh Lime Soda",  description: "Sweet, salty, or both",                    priceMinor: 4000,  category: "Drinks", emoji: "🥤", position: 8 },
    ],
  });

  console.log("Seeded.");
  console.log(`  Admin phone:    ${adminPhone}  → log in at /login, then visit /admin`);
  console.log(`  Delivery phone: ${deliveryPhone}  → log in at /login, then visit /delivery`);
  console.log(`  OTP in dev: any 6-digit code works (123456 is convenient).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
