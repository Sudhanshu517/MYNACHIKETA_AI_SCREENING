import 'dotenv/config';
import app from './app';
import { connectDatabase } from './config/database';

const PORT = parseInt(process.env.PORT || '5000', 10);

async function main() {
  await connectDatabase();

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
