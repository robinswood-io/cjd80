import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  type InsertMemberTag,
  type InsertMemberTagAssignment,
  type InsertMemberTask,
  type InsertMemberContact,
  assignMemberTagSchema,
  insertMemberContactSchema,
  insertMemberRelationSchema,
  insertMemberTagSchema,
  insertMemberTaskSchema,
  updateMemberContactSchema,
  updateMemberTagSchema,
  updateMemberTaskSchema,
} from '../../../../shared/schema';
import {
  type MembersDeps,
  asPlainRecord,
  handleMembersZodError,
  storageErr,
} from './members-shared';

export async function getAllTagsImpl(deps: MembersDeps) {
  const result = await deps.storageService.instance.getAllTags();
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function createTagImpl(deps: MembersDeps, data: unknown) {
  try {
    const validatedData = insertMemberTagSchema.parse(data);
    const result = await deps.storageService.instance.createTag(validatedData);
    if (!result.success) {
      const err = storageErr(result);
      if (err.name === 'DuplicateError') throw new ConflictException(err.message);
      throw new BadRequestException(err.message);
    }
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function updateTagImpl(deps: MembersDeps, id: string, data: unknown) {
  try {
    const validatedData = updateMemberTagSchema.parse(data);
    const patch: Partial<InsertMemberTag> = {
      ...(validatedData.name !== undefined ? { name: validatedData.name } : {}),
      ...(validatedData.color !== undefined ? { color: validatedData.color } : {}),
      ...(validatedData.description !== undefined ? { description: validatedData.description } : {}),
    };
    const result = await deps.storageService.instance.updateTag(id, patch);
    if (!result.success) {
      const err = storageErr(result);
      if (err.name === 'NotFoundError') throw new NotFoundException(err.message);
      throw new BadRequestException(err.message);
    }
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function deleteTagImpl(deps: MembersDeps, id: string) {
  const result = await deps.storageService.instance.deleteTag(id);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
}

export async function getMemberTagsImpl(deps: MembersDeps, email: string) {
  const result = await deps.storageService.instance.getTagsByMember(email);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function assignTagToMemberImpl(deps: MembersDeps, email: string, data: unknown, userEmail?: string) {
  try {
    const validatedData = assignMemberTagSchema.parse({
      ...asPlainRecord(data),
      memberEmail: email,
      assignedBy: userEmail,
    });
    const assignment: InsertMemberTagAssignment = {
      memberEmail: validatedData.memberEmail,
      tagId: validatedData.tagId,
      ...(validatedData.assignedBy !== undefined ? { assignedBy: validatedData.assignedBy } : {}),
    };
    const result = await deps.storageService.instance.assignTagToMember(assignment);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function removeTagFromMemberImpl(deps: MembersDeps, email: string, tagId: string) {
  const result = await deps.storageService.instance.removeTagFromMember(email, tagId);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
}

export async function getMemberTasksImpl(deps: MembersDeps, email: string) {
  const result = await deps.storageService.instance.getTasksByMember(email);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function createMemberTaskImpl(deps: MembersDeps, email: string, data: unknown, userEmail?: string) {
  try {
    const validatedData = insertMemberTaskSchema.parse({
      ...asPlainRecord(data),
      memberEmail: email,
      createdBy: userEmail || 'system',
    });
    const result = await deps.storageService.instance.createTask(validatedData);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function updateTaskImpl(deps: MembersDeps, id: string, data: unknown, userEmail?: string) {
  try {
    const validatedData = updateMemberTaskSchema.parse(data);
    const completedBy = validatedData.status === 'completed' && !validatedData.completedBy
      ? userEmail
      : validatedData.completedBy;
    const patch: Partial<InsertMemberTask> = {
      ...(validatedData.title !== undefined ? { title: validatedData.title } : {}),
      ...(validatedData.description !== undefined ? { description: validatedData.description } : {}),
      ...(validatedData.taskType !== undefined ? { taskType: validatedData.taskType } : {}),
      ...(validatedData.status !== undefined ? { status: validatedData.status } : {}),
      ...(validatedData.dueDate !== undefined && validatedData.dueDate !== null ? { dueDate: validatedData.dueDate } : {}),
      ...(validatedData.assignedTo !== undefined ? { assignedTo: validatedData.assignedTo } : {}),
      ...(completedBy !== undefined ? { completedBy } : {}),
    };
    const result = await deps.storageService.instance.updateTask(id, patch);
    if (!result.success) {
      const err = storageErr(result);
      if (err.name === 'NotFoundError') throw new NotFoundException(err.message);
      throw new BadRequestException(err.message);
    }
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function deleteTaskImpl(deps: MembersDeps, id: string) {
  const result = await deps.storageService.instance.deleteTask(id);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
}

export async function getMemberRelationsImpl(deps: MembersDeps, email: string) {
  const result = await deps.storageService.instance.getRelationsByMember(email);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function createMemberRelationImpl(deps: MembersDeps, email: string, data: unknown, userEmail?: string) {
  try {
    const validatedData = insertMemberRelationSchema.parse({
      ...asPlainRecord(data),
      memberEmail: email,
      createdBy: userEmail,
    });
    const result = await deps.storageService.instance.createRelation(validatedData);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function deleteRelationImpl(deps: MembersDeps, id: string) {
  const result = await deps.storageService.instance.deleteRelation(id);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
}

export async function getAllRelationsImpl(deps: MembersDeps) {
  const result = await deps.storageService.instance.getAllRelations();
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function getAllTasksImpl(deps: MembersDeps, filters?: { status?: string | undefined; assignedTo?: string | undefined }) {
  const cleanFilters = filters
    ? {
      ...(filters.status !== undefined ? { status: filters.status } : {}),
      ...(filters.assignedTo !== undefined ? { assignedTo: filters.assignedTo } : {}),
    }
    : undefined;
  const result = await deps.storageService.instance.getAllTasks(cleanFilters);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function getMemberContactsImpl(deps: MembersDeps, memberEmail: string) {
  const result = await deps.storageService.instance.getMemberContacts(memberEmail);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function createMemberContactImpl(deps: MembersDeps, memberEmail: string, data: unknown, userEmail: string) {
  try {
    const validatedData = insertMemberContactSchema.parse({
      ...asPlainRecord(data),
      memberEmail,
      createdBy: userEmail,
    });
    const result = await deps.storageService.instance.createMemberContact(validatedData);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function updateMemberContactImpl(deps: MembersDeps, id: string, data: unknown) {
  try {
    const validatedData = updateMemberContactSchema.parse(data);
    const patch: Partial<InsertMemberContact> = {
      ...(validatedData.type !== undefined ? { type: validatedData.type } : {}),
      ...(validatedData.subject !== undefined ? { subject: validatedData.subject } : {}),
      ...(validatedData.date !== undefined ? { date: validatedData.date } : {}),
      ...(validatedData.startTime !== undefined ? { startTime: validatedData.startTime } : {}),
      ...(validatedData.duration !== undefined ? { duration: validatedData.duration } : {}),
      ...(validatedData.description !== undefined ? { description: validatedData.description } : {}),
      ...(validatedData.notes !== undefined ? { notes: validatedData.notes } : {}),
    };
    const result = await deps.storageService.instance.updateMemberContact(id, patch);
    if (!result.success) {
      const err = storageErr(result);
      if (err.name === 'NotFoundError') throw new NotFoundException(err.message);
      throw new BadRequestException(err.message);
    }
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function deleteMemberContactImpl(deps: MembersDeps, id: string) {
  const result = await deps.storageService.instance.deleteMemberContact(id);
  if (!result.success) {
    const err = storageErr(result);
    if (err.name === 'NotFoundError') throw new NotFoundException(err.message);
    throw new BadRequestException(err.message);
  }
}
