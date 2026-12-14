import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ListsService } from './lists.service.js';

@Public()
@Controller('lists')
export class ListsController {
  constructor(private readonly lists: ListsService) {}

  /** Department and upazila dropdowns for the register and profile forms. */
  @Get()
  get() {
    return this.lists.activeLists();
  }
}
