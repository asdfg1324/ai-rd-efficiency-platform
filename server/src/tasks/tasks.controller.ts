import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { AppConfig } from '../config/app-config';
import { parseCreateTaskBody, parseListQuery } from './dto/create-task.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(
    private readonly tasks: TasksService,
    private readonly config: AppConfig,
  ) {}

  @Post()
  async create(@Body() body: unknown): Promise<{ taskId: string }> {
    return this.tasks.create(parseCreateTaskBody(body, this.config.maxInputChars));
  }

  @Get()
  async list(@Query() query: Record<string, unknown>) {
    return this.tasks.list(parseListQuery(query));
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    return this.tasks.detail(id);
  }

  @Post(':id/retry')
  async retry(@Param('id') id: string): Promise<{ taskId: string }> {
    return this.tasks.retry(id);
  }

  @Delete(':id')
  async remove(@Param('id') id: string): Promise<{ ok: true }> {
    return this.tasks.remove(id);
  }
}
