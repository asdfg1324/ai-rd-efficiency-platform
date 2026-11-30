import { Body, Controller, Delete, Get, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { bizErrors } from '../common/biz.exception';
import { KnowledgeService } from './knowledge.service';

@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: { title?: string; lang?: string },
  ): Promise<{ docId: string; chunkCount: number }> {
    if (!file) throw bizErrors.validation('请选择要上传的规范文档（字段名 file）');
    return this.knowledge.ingest(file, { title: body?.title, lang: body?.lang });
  }

  @Get()
  async list() {
    return this.knowledge.list();
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.knowledge.remove(id);
  }
}
