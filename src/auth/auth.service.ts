import { Injectable, InternalServerErrorException, UnauthorizedException, BadRequestException, Logger } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SignUpDto, LoginDto } from './dto/auth.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  private supabase: SupabaseClient;
  private readonly logger = new Logger(AuthService.name);

  constructor(private prisma: PrismaService) {
    this.supabase = createClient(
      process.env.SUPABASE_URL as string,
      process.env.SUPABASE_KEY as string
    );
  }

  async signUp(signUpDto: SignUpDto) {
    // 1. Create User in Supabase Auth
    const { data: authData, error: authError } = await this.supabase.auth.signUp({
      email: signUpDto.email,
      password: signUpDto.password,
      options: {
        data: {
          name: signUpDto.name,
        }
      }
    });

    if (authError) {
      this.logger.error(`Supabase signup error: ${authError.message}`);
      throw new BadRequestException(authError.message);
    }

    if (!authData.user) {
      throw new InternalServerErrorException('Failed to create user correctly in Supabase');
    }

    // 2. Sync User to Local Prisma Database for Relationships
    let localUser;
    try {
      localUser = await (this.prisma as any).user.create({
        data: {
          id: authData.user.id, // Explicitly map Supabase UUID to Prisma UUID
          email: signUpDto.email,
          name: signUpDto.name,
        }
      });
    } catch (dbError) {
      this.logger.error(`Prisma user sync error: ${dbError.message}`);
      throw new InternalServerErrorException('Database sync failed during account creation.');
    }

    return {
      message: 'Signup successful',
      user: localUser,
      session: authData.session,
    };
  }

  async login(loginDto: LoginDto) {
    // Authenticate with Supabase Auth
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email: loginDto.email,
      password: loginDto.password,
    });

    if (error) {
      this.logger.error(`Supabase login error: ${error.message}`);
      throw new UnauthorizedException('Invalid email or password');
    }

    // Retrieve local user data for frontend Context
    const localUser = await (this.prisma as any).user.findUnique({
      where: { email: loginDto.email }, // we search by email since ID isn't directly passed via standard DTO
    });

    return {
      message: 'Login successful',
      user: localUser || { id: data.user.id, email: data.user.email },
      session: data.session,
    };
  }
}
