const express = require('express');
const pool = require('./db');

const swaggerUi = require('swagger-ui-express');
const swaggerJSDoc = require('swagger-jsdoc');

const app = express();
app.use(express.json());

/**
 * Swagger (OpenAPI 3.0)
 */
const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'HR API',
      version: '1.0.0',
      description: 'Simple HR API with PostgreSQL',
    },
    servers: [{ url: 'http://localhost:3000' }],
    components: {
      schemas: {
        Employee: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            first_name: { type: 'string', example: 'Demo' },
            last_name: { type: 'string', example: 'User' },
            email: { type: 'string', example: 'demo@example.com' },
            position: { type: 'string', example: 'Developer' },
            created_at: { type: 'string', example: '2026-02-04T10:16:08.312Z' },
          },
        },
        CreateEmployeeRequest: {
          type: 'object',
          required: ['first_name', 'last_name', 'email', 'position'],
          properties: {
            first_name: { type: 'string', example: 'John' },
            last_name: { type: 'string', example: 'Doe' },
            email: { type: 'string', example: 'john.doe@example.com' },
            position: { type: 'string', example: 'Developer' },
          },
        },
        Error: {
          type: 'object',
          properties: { error: { type: 'string' } },
        },
      },
    },
  },
  apis: [__filename], // อ่าน JSDoc จากไฟล์นี้
});

app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/**
 * @openapi
 * /employees:
 *   get:
 *     summary: List all employees
 *     tags: [Employees]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Employee'
 *       500:
 *         description: DB error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
app.get('/employees', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM employees ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

/**
 * @openapi
 * /employees:
 *   post:
 *     summary: Create an employee
 *     tags: [Employees]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateEmployeeRequest'
 *     responses:
 *       201:
 *         description: Created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Employee'
 *       409:
 *         description: Email already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: DB error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
app.post('/employees', async (req, res) => {
  const { first_name, last_name, email, position } = req.body || {};

  // basic validation
  if (!first_name || !last_name || !email || !position) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const insert = `
      INSERT INTO employees (first_name, last_name, email, position)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    const result = await pool.query(insert, [first_name, last_name, email, position]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    // unique violation (email)
    if (err && err.code === '23505') {
      return res.status(409).json({ error: 'Email already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

/**
 * @openapi
 * /employees/{id}:
 *   delete:
 *     summary: Delete an employee by id
 *     tags: [Employees]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Employee ID
 *     responses:
 *       204:
 *         description: Deleted
 *       404:
 *         description: Not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: DB error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
app.delete('/employees/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });

  try {
    const result = await pool.query('DELETE FROM employees WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Employee not found' });
    return res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

app.listen(3000, () => {
  console.log('API running on port 3000');
  console.log('Swagger UI: http://localhost:3000/docs');
});
