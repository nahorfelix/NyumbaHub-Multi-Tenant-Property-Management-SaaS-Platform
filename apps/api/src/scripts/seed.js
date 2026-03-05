import pg from "pg";
import bcrypt from "bcryptjs";

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL
});

const adminHash = await bcrypt.hash("Admin@12345", 10);
const landlordHash = await bcrypt.hash("Landlord@123", 10);
const tenantHash = await bcrypt.hash("Tenant@12345", 10);

const landlordSeed = [
  { name: "Amani Homes Ltd", email: "landlord1@propertysaas.com", location: "Westlands, Nairobi" },
  { name: "Safari Residences", email: "landlord2@propertysaas.com", location: "Kilimani, Nairobi" },
  { name: "Lakeview Living", email: "landlord3@propertysaas.com", location: "Kisumu CBD" },
  { name: "Mombasa Heights", email: "landlord4@propertysaas.com", location: "Nyali, Mombasa" },
  { name: "Rift Valley Nest", email: "landlord5@propertysaas.com", location: "Nakuru Town" },
  { name: "GreenCourt Properties", email: "landlord6@propertysaas.com", location: "Thika Road, Nairobi" },
  { name: "Coastline Urban Homes", email: "landlord7@propertysaas.com", location: "Bamburi, Mombasa" }
];

const apartmentBlocks = ["Emerald Court", "Skyline Residency", "Maple Suites", "Urban Vista"];

const unitModels = [
  {
    label: "Bedsitter",
    propertyType: "studio",
    bedrooms: 0,
    bathrooms: 1,
    monthlyRent: [9500, 15000],
    deposit: [9500, 15000]
  },
  {
    label: "One Bedroom",
    propertyType: "apartment",
    bedrooms: 1,
    bathrooms: 1,
    monthlyRent: [18000, 32000],
    deposit: [18000, 32000]
  },
  {
    label: "Two Bedroom",
    propertyType: "apartment",
    bedrooms: 2,
    bathrooms: 2,
    monthlyRent: [32000, 60000],
    deposit: [32000, 60000]
  },
  {
    label: "Three Bedroom",
    propertyType: "house",
    bedrooms: 3,
    bathrooms: 2,
    monthlyRent: [55000, 95000],
    deposit: [55000, 95000]
  }
];

const modernAmenities = [
  "High-speed internet ready",
  "Water storage backup",
  "24/7 security",
  "CCTV surveillance",
  "Ample parking",
  "Borehole water",
  "Modern fitted kitchen",
  "Children play area",
  "Rooftop lounge",
  "Gym access"
];

const imagePool = [
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1493666438817-866a91353ca9?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1449844908441-8829872d2607?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1576941089067-2de3c901e126?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1617098474202-0d0d7f60aa4f?auto=format&fit=crop&w=1400&q=80"
];

const pickInRange = ([min, max]) => Math.round(min + Math.random() * (max - min));
const pickAmenities = () => modernAmenities.filter(() => Math.random() > 0.45).slice(0, 5);
const randomImage = () => imagePool[Math.floor(Math.random() * imagePool.length)];
const monthKey = (date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
const addMonths = (base, delta) => {
  const date = new Date(base);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date;
};

try {
  await client.connect();
  await client.query(
    `
    INSERT INTO users (role, name, email, password_hash)
    VALUES ('admin', 'Platform Admin', 'admin@propertysaas.com', $1)
    ON CONFLICT (email) DO NOTHING
    `,
    [adminHash]
  );

  for (let landlordIndex = 0; landlordIndex < landlordSeed.length; landlordIndex += 1) {
    const landlord = landlordSeed[landlordIndex];
    const landlordResult = await client.query(
      `
      INSERT INTO users (role, name, email, password_hash, landlord_id)
      VALUES ('landlord', $1, $2, $3, NULL)
      ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
      `,
      [landlord.name, landlord.email, landlordHash]
    );

    const landlordId = landlordResult.rows[0].id;
    await client.query(
      `
      INSERT INTO landlord_profiles (landlord_id, company_name, payment_details)
      VALUES ($1, $2, $3)
      ON CONFLICT (landlord_id)
      DO UPDATE SET company_name = EXCLUDED.company_name, payment_details = EXCLUDED.payment_details
      `,
      [
        landlordId,
        landlord.name,
        JSON.stringify({
          bankName: "Equity Bank Kenya",
          accountName: landlord.name,
          accountNumber: `${Math.floor(10000000 + Math.random() * 89999999)}`,
          paybill: "247247"
        })
      ]
    );

    const existingCount = await client.query(
      `SELECT COUNT(*)::int AS total FROM properties WHERE landlord_id = $1`,
      [landlordId]
    );
    if (existingCount.rows[0].total < 80) {
      for (const block of apartmentBlocks) {
        for (let unit = 1; unit <= 20; unit += 1) {
          const model = unitModels[(unit - 1) % unitModels.length];
          const monthlyRent = pickInRange(model.monthlyRent);
          const depositAmount = pickInRange(model.deposit);
          const title = `${block} - Unit ${String(unit).padStart(2, "0")} (${model.label})`;

          const propertyResult = await client.query(
            `
            INSERT INTO properties(
              landlord_id, title, description, location, property_type,
              monthly_rent, deposit_amount, bedrooms, bathrooms, amenities, occupancy, is_public
            )
            VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'vacant',TRUE)
            RETURNING id
            `,
            [
              landlordId,
              title,
              `${model.label} in ${block}, ${landlord.location}. Features modern finishes, reliable utilities, and secure community living.`,
              landlord.location,
              model.propertyType,
              monthlyRent,
              depositAmount,
              model.bedrooms,
              model.bathrooms,
              pickAmenities()
            ]
          );

          await client.query(
            `INSERT INTO property_images(property_id, url) VALUES($1, $2)`,
            [propertyResult.rows[0].id, randomImage()]
          );
        }
      }
    }

    const landlordProperties = await client.query(
      `SELECT id FROM properties WHERE landlord_id = $1`,
      [landlordId]
    );
    for (const property of landlordProperties.rows) {
      const imageCount = await client.query(
        `SELECT COUNT(*)::int AS total FROM property_images WHERE property_id = $1`,
        [property.id]
      );
      if (imageCount.rows[0].total >= 3) {
        continue;
      }
      const needed = 3 - imageCount.rows[0].total;
      for (let i = 0; i < needed; i += 1) {
        await client.query(`INSERT INTO property_images(property_id, url) VALUES($1, $2)`, [property.id, randomImage()]);
      }
    }

    // Create realistic occupied demo units, tenants, leases and monthly payment history.
    const existingLeases = await client.query(
      `SELECT COUNT(*)::int AS total FROM leases WHERE landlord_id = $1`,
      [landlordId]
    );
    if (existingLeases.rows[0].total === 0) {
      const rentableUnits = await client.query(
        `
        SELECT id, title, monthly_rent, deposit_amount
        FROM properties
        WHERE landlord_id = $1
        ORDER BY created_at ASC
        LIMIT 24
        `,
        [landlordId]
      );

      const demoTenants = [];
      for (let i = 1; i <= 24; i += 1) {
        const tenantEmail = `tenant.l${landlordIndex + 1}.${String(i).padStart(2, "0")}@propertysaas.com`;
        const tenantName = `Tenant ${landlordIndex + 1}-${String(i).padStart(2, "0")}`;
        const tenantResult = await client.query(
          `
          INSERT INTO users (role, landlord_id, name, email, password_hash)
          VALUES ('tenant', $1, $2, $3, $4)
          ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
          RETURNING id, email, name
          `,
          [landlordId, tenantName, tenantEmail, tenantHash]
        );
        demoTenants.push(tenantResult.rows[0]);
      }

      const today = new Date();
      const current = monthKey(today);
      const previous = monthKey(addMonths(today, -1));
      const previous2 = monthKey(addMonths(today, -2));

      for (let i = 0; i < rentableUnits.rows.length; i += 1) {
        const unit = rentableUnits.rows[i];
        const tenant = demoTenants[i];
        const startDate = addMonths(today, -(i % 6));
        const paymentDay = (i % 24) + 1;

        const leaseResult = await client.query(
          `
          INSERT INTO leases(
            landlord_id, tenant_id, property_id, start_date,
            monthly_rent, deposit_amount, payment_day_of_month
          )
          VALUES($1,$2,$3,$4,$5,$6,$7)
          RETURNING id
          `,
          [
            landlordId,
            tenant.id,
            unit.id,
            startDate.toISOString().slice(0, 10),
            unit.monthly_rent,
            unit.deposit_amount,
            paymentDay
          ]
        );

        await client.query(`UPDATE properties SET occupancy = 'occupied' WHERE id = $1`, [unit.id]);

        const leaseId = leaseResult.rows[0].id;
        const previousStatus = "paid";
        const previous2Status = "paid";
        const currentStatus = i % 6 === 0 ? "overdue" : i % 4 === 0 ? "pending" : "paid";

        const monthData = [
          [previous2, previous2Status],
          [previous, previousStatus],
          [current, currentStatus]
        ];

        for (const [paymentMonth, status] of monthData) {
          await client.query(
            `
            INSERT INTO payments(lease_id, landlord_id, tenant_id, payment_month, amount, status, proof_url)
            VALUES($1,$2,$3,$4,$5,$6,$7)
            ON CONFLICT (lease_id, payment_month)
            DO UPDATE SET amount = EXCLUDED.amount, status = EXCLUDED.status, proof_url = EXCLUDED.proof_url
            `,
            [
              leaseId,
              landlordId,
              tenant.id,
              paymentMonth,
              unit.monthly_rent,
              status,
              status === "paid"
                ? "https://images.unsplash.com/photo-1579621970795-87facc2f976d?auto=format&fit=crop&w=800&q=80"
                : null
            ]
          );
        }
      }
    }
  }

  console.log("Seed complete:");
  console.log("- admin: admin@propertysaas.com / Admin@12345");
  console.log("- landlords: landlord1@propertysaas.com ... landlord7@propertysaas.com / Landlord@123");
  console.log("- tenants demo password: Tenant@12345");
  console.log("- created at least 560 modern rental units in KES pricing with occupied, paid, pending, and overdue samples.");
} catch (error) {
  console.error("Seeding failed:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
