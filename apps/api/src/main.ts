import { NestFactory } from '@nestjs/core';
import { APP_NAME } from '@knowledge-hub/utils';
import { AppModule } from './app.module';

const DEFAULT_PORT = 3000;

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  const port = Number(process.env['PORT'] ?? DEFAULT_PORT);
  await app.listen(port);
  console.log(`${APP_NAME} api listening on port ${port}`);
}

void bootstrap();
