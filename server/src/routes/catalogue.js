import { Router } from 'express';
import { validationFailed } from '../errors.js';

// ?serviceId=... : the value is a parameter, never part of the SQL. Anything that is not an id
// that exists simply matches nothing.
function serviceFilter(req) {
  const v = req.query.serviceId;
  if (v === undefined) return null;
  if (typeof v !== 'string') throw validationFailed({ serviceId: 'Mã dịch vụ phải là một giá trị.' });
  return v;
}

export function catalogueRoutes({ pool }) {
  const router = Router();
  const none = (v) => v !== null && v.includes('\u0000'); // PostgreSQL cannot hold a NUL in text

  router.get('/services', async (req, res) => {
    const { rows } = await pool.query(
      'select id, name, description, from_price, price_unit, shoot_types from services order by pos',
    );
    res.json(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        fromPrice: r.from_price,
        priceUnit: r.price_unit,
        shootTypes: r.shoot_types,
      })),
    );
  });

  router.get('/packages', async (req, res) => {
    const serviceId = serviceFilter(req);
    if (none(serviceId)) return res.json([]);
    const { rows } = await pool.query(
      'select id, service_id, name, description, duration_hours, max_photos, price, price_unit, includes from packages where ($1::text is null or service_id = $1) order by pos',
      [serviceId],
    );
    res.json(
      rows.map((r) => ({
        id: r.id,
        serviceId: r.service_id,
        name: r.name,
        description: r.description,
        durationHours: r.duration_hours,
        maxPhotos: r.max_photos,
        price: r.price,
        priceUnit: r.price_unit,
        includes: r.includes,
      })),
    );
  });

  router.get('/extras', async (req, res) => {
    const { rows } = await pool.query('select id, name, description, price from extras order by pos');
    res.json(rows);
  });

  router.get('/photos', async (req, res) => {
    const serviceId = serviceFilter(req);
    if (none(serviceId)) return res.json([]);
    const { rows } = await pool.query(
      'select id, service_id, title, url from sample_photos where ($1::text is null or service_id = $1) order by pos',
      [serviceId],
    );
    res.json(rows.map((r) => ({ id: r.id, serviceId: r.service_id, title: r.title, url: r.url })));
  });

  router.get('/reviews', async (req, res) => {
    const serviceId = serviceFilter(req);
    if (none(serviceId)) return res.json([]);
    const { rows } = await pool.query(
      'select id, service_id, author, rating, text, date from reviews where ($1::text is null or service_id = $1) order by pos',
      [serviceId],
    );
    res.json(
      rows.map((r) => ({
        id: r.id,
        serviceId: r.service_id,
        author: r.author,
        rating: r.rating,
        text: r.text,
        date: r.date,
      })),
    );
  });

  return router;
}
