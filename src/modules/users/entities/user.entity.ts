import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { Exclude } from 'class-transformer';
import { File } from '../../files/entities/file.entity';
import { ApiProperty } from '@nestjs/swagger';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  email: string;

  @Column()
  @Exclude()
  password: string;

  @Column({ nullable: true })
  @Exclude()
  resetPasswordToken?: string;

  @Column({ nullable: true })
  @Exclude()
  resetPasswordExpires?: Date;

  @OneToMany(() => File, file => file.user)
  @ApiProperty({ type: () => [File] })
  files: File[];  

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date ;

  @UpdateDateColumn()
  updatedAt: Date;
}