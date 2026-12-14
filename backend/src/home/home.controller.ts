import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { HomeService } from './home.service.js';

@Public()
@Controller('home')
export class HomeController {
  constructor(private readonly home: HomeService) {}

  /** Live numbers and the next 3 events for the home page. */
  @Get()
  get() {
    return this.home.summary();
  }
}
