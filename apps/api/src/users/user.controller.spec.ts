import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { REQUIRED_ROLES_KEY } from '../access/access.decorators';
import { UserController } from './user.controller';

describe('UserController', () => {
  it('requires a clinic manager to create users directly', () => {
    const requiredRoles = new Reflector().get<string[]>(
      REQUIRED_ROLES_KEY,
      UserController.prototype.create,
    );

    expect(requiredRoles).toEqual(['CLINICA_GESTOR']);
  });
});
