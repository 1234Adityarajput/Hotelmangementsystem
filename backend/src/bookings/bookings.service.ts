import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { QueryBookingDto } from './dto/query-booking.dto';
import { CancelBookingDto } from './dto/cancel-booking.dto';

const GROUP_TAG_REGEX = /\[RES_GROUP:(GRP-\d{6}-\d+)\]/;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  private extractGroupCode(notes?: string | null): string | null {
    if (!notes) return null;
    const m = notes.match(GROUP_TAG_REGEX);
    return m ? m[1] : null;
  }

  private stripGroupTag(notes?: string | null): string {
    if (!notes) return '';
    return notes.replace(/\[RES_GROUP:GRP-\d{6}-\d+\]\s*/g, '').trim();
  }

  private async generateGroupCode(tx?: any): Promise<string> {
    const client = tx || this.prisma;
    const today = new Date();
    const prefix = `GRP-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}`;

    const existing = await client.booking.findMany({
      where: { notes: { contains: `[RES_GROUP:${prefix}-` } },
      select: { notes: true },
    });

    let maxSeq = 0;
    const used = new Set<string>();
    for (const b of existing) {
      const code = this.extractGroupCode(b.notes);
      if (code && code.startsWith(prefix)) {
        used.add(code);
        const parts = code.split('-');
        const seq = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
      }
    }

    let candidateSeq = maxSeq + 1;
    let candidate = `${prefix}-${String(candidateSeq).padStart(4, '0')}`;
    while (used.has(candidate)) {
      candidateSeq++;
      candidate = `${prefix}-${String(candidateSeq).padStart(4, '0')}`;
    }
    return candidate;
  }

  private async generateBookingNumbers(count: number, tx?: any): Promise<string[]> {
    const client = tx || this.prisma;
    const today = new Date();
    const prefix = `BKG-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}`;

    const existingBookings = await client.booking.findMany({
      where: { bookingNumber: { startsWith: prefix } },
      select: { bookingNumber: true },
    });

    const usedNumbers = new Set(existingBookings.map((b: any) => b.bookingNumber));

    let maxSeq = 0;
    for (const b of existingBookings) {
      const parts = b.bookingNumber.split('-');
      const seqStr = parts[parts.length - 1];
      const seq = parseInt(seqStr, 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }

    const generated: string[] = [];
    let candidateSeq = maxSeq + 1;
    while (generated.length < count) {
      const candidate = `${prefix}-${String(candidateSeq).padStart(4, '0')}`;
      if (!usedNumbers.has(candidate)) {
        usedNumbers.add(candidate);
        generated.push(candidate);
      }
      candidateSeq++;
    }

    return generated;
  }

  private sortRoomsNumerically<T extends { room?: { roomNumber?: string } }>(list: T[]): T[] {
    return list.slice().sort((a, b) =>
      String(a.room?.roomNumber || '').localeCompare(String(b.room?.roomNumber || ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      }),
    );
  }

  async findAll(query: QueryBookingDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    if (query.grouped === 'true') {
      const baseWhere: any = {};
      if (query.roomId) baseWhere.roomId = query.roomId;
      if (query.guestId) baseWhere.primaryGuestId = query.guestId;
      if (query.search) {
        const term = query.search.trim();
        baseWhere.OR = [
          { bookingNumber: { contains: term, mode: 'insensitive' } },
          { notes: { contains: term, mode: 'insensitive' } },
          { primaryGuest: { fullName: { contains: term, mode: 'insensitive' } } },
          { primaryGuest: { mobileNumber: { contains: term } } },
          { room: { roomNumber: { contains: term, mode: 'insensitive' } } },
        ];
      }

      const matchingBookings = await this.prisma.booking.findMany({
        where: baseWhere,
        orderBy: [{ createdAt: 'desc' }, { checkInDate: 'desc' }],
        include: {
          primaryGuest: true,
          room: { include: { roomType: true } },
          bookingGuests: { include: { guest: true } },
          payments: true,
          invoices: true,
        },
      });

      // If search/filter matched some bookings in a group, load any missing sibling rooms of those groups
      const matchedGroupCodes = Array.from(
        new Set(matchingBookings.map((b) => this.extractGroupCode(b.notes)).filter(Boolean) as string[]),
      );
      const allBookingsMap = new Map<string, any>();
      for (const b of matchingBookings) {
        allBookingsMap.set(b.id, b);
      }

      if (matchedGroupCodes.length > 0) {
        const siblings = await this.prisma.booking.findMany({
          where: {
            OR: matchedGroupCodes.map((gc) => ({ notes: { contains: `[RES_GROUP:${gc}]` } })),
          },
          orderBy: [{ createdAt: 'desc' }, { checkInDate: 'desc' }],
          include: {
            primaryGuest: true,
            room: { include: { roomType: true } },
            bookingGuests: { include: { guest: true } },
            payments: true,
            invoices: true,
          },
        });
        for (const s of siblings) {
          allBookingsMap.set(s.id, s);
        }
      }

      const groupBuckets = new Map<string, any[]>();
      const orderedKeys: string[] = [];
      const sortedAll = Array.from(allBookingsMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

      for (const b of sortedAll) {
        const gc = this.extractGroupCode(b.notes);
        const key = gc || b.id;
        if (!groupBuckets.has(key)) {
          groupBuckets.set(key, []);
          orderedKeys.push(key);
        }
        groupBuckets.get(key)!.push(b);
      }

      const groupedEntries = orderedKeys
        .map((key) => {
          const members = this.sortRoomsNumerically(groupBuckets.get(key)!);
          const gc = this.extractGroupCode(members[0]?.notes);
          const reservedRooms = members.filter((m) => m.bookingStatus === 'RESERVED');
          const checkedInRooms = members.filter((m) => m.bookingStatus === 'CHECKED_IN');
          const checkedOutRooms = members.filter((m) => m.bookingStatus === 'CHECKED_OUT');
          const cancelledRooms = members.filter((m) => m.bookingStatus === 'CANCELLED');
          const activeRooms = members.filter((m) => m.bookingStatus !== 'CANCELLED');

          let groupStatus: string = members[0].bookingStatus;
          if (members.length > 1 || gc) {
            if (cancelledRooms.length === members.length) {
              groupStatus = 'CANCELLED';
            } else if (cancelledRooms.length > 0 && activeRooms.length > 0) {
              groupStatus = 'PARTIALLY_CANCELLED';
            } else if (checkedInRooms.length > 0 && reservedRooms.length > 0) {
              groupStatus = 'PARTIALLY_CHECKED_IN';
            } else if (checkedInRooms.length > 0) {
              groupStatus = 'CHECKED_IN';
            } else if (checkedOutRooms.length === members.length) {
              groupStatus = 'CHECKED_OUT';
            } else if (reservedRooms.length > 0) {
              groupStatus = 'RESERVED';
            }
          }

          // Pick primary representative (prefer active room, fallback first)
          const rep = reservedRooms[0] || checkedInRooms[0] || checkedOutRooms[0] || members[0];
          const totalAdvanceAmount = members.reduce((sum, m) => sum + Number(m.advanceAmount || 0), 0);

          return {
            ...rep,
            isGroup: members.length > 1 || Boolean(gc),
            groupCode: gc,
            totalRooms: members.length,
            groupStatus,
            cleanNotes: this.stripGroupTag(rep.notes),
            totalAdvanceAmount,
            reservedRooms,
            checkedInRooms,
            checkedOutRooms,
            cancelledRooms,
            activeRooms,
            groupBookings: members,
          };
        })
        .filter((entry) => {
          if (!query.status) return true;
          return entry.groupBookings.some((m: any) => m.bookingStatus === query.status);
        });

      const total = groupedEntries.length;
      const paginatedItems = groupedEntries.slice(skip, skip + limit);

      return {
        items: paginatedItems,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
    }

    const where: any = {};
    if (query.status) {
      where.bookingStatus = query.status;
    }
    if (query.roomId) {
      where.roomId = query.roomId;
    }
    if (query.guestId) {
      where.primaryGuestId = query.guestId;
    }
    if (query.search) {
      const term = query.search.trim();
      where.OR = [
        { bookingNumber: { contains: term, mode: 'insensitive' } },
        { primaryGuest: { fullName: { contains: term, mode: 'insensitive' } } },
        { primaryGuest: { mobileNumber: { contains: term } } },
        { room: { roomNumber: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        skip,
        take: limit,
        orderBy: [
          { createdAt: 'desc' },
          { checkInDate: 'desc' },
        ],
        include: {
          primaryGuest: true,
          room: { include: { roomType: true } },
          bookingGuests: { include: { guest: true } },
          payments: true,
          invoices: true,
        },
      }),
      this.prisma.booking.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        primaryGuest: true,
        room: { include: { roomType: true } },
        bookingGuests: { include: { guest: true } },
        bookingItems: { include: { item: true } },
        payments: { orderBy: { paymentDate: 'desc' } },
        invoices: { include: { payments: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }

    const groupCode = this.extractGroupCode(booking.notes);
    let groupBookings: any[] = [booking];
    if (groupCode) {
      const siblings = await this.prisma.booking.findMany({
        where: { notes: { contains: `[RES_GROUP:${groupCode}]` } },
        include: {
          primaryGuest: true,
          room: { include: { roomType: true } },
          bookingGuests: { include: { guest: true } },
          payments: true,
          invoices: true,
        },
      });
      if (siblings.length > 0) {
        groupBookings = this.sortRoomsNumerically(siblings);
      }
    }

    return {
      ...booking,
      groupCode,
      cleanNotes: this.stripGroupTag(booking.notes),
      isGroup: groupBookings.length > 1 || Boolean(groupCode),
      groupBookings,
    };
  }

  async create(dto: CreateBookingDto) {
    const primaryGuest = await this.prisma.guest.findUnique({ where: { id: dto.primaryGuestId } });
    if (!primaryGuest) {
      throw new NotFoundException(`Primary guest with ID ${dto.primaryGuestId} not found`);
    }

    const rawRoomIds = dto.roomIds && dto.roomIds.length > 0
      ? dto.roomIds
      : dto.roomId
      ? [dto.roomId]
      : [];

    if (rawRoomIds.length === 0) {
      throw new BadRequestException('Please select at least one room to reserve');
    }

    const uniqueRoomIds = Array.from(new Set(rawRoomIds));
    if (uniqueRoomIds.length !== rawRoomIds.length) {
      throw new BadRequestException('Duplicate rooms selected. Please select distinct rooms.');
    }

    if (dto.numberOfRooms !== undefined && uniqueRoomIds.length !== dto.numberOfRooms) {
      throw new BadRequestException(`Please select all ${dto.numberOfRooms} rooms (currently ${uniqueRoomIds.length} selected).`);
    }

    const foundRooms = await this.prisma.room.findMany({
      where: { id: { in: uniqueRoomIds } },
      include: { roomType: true },
    });
    const roomMap = new Map(foundRooms.map((r) => [r.id, r]));

    const targetRooms = uniqueRoomIds.map((rid) => {
      const room = roomMap.get(rid);
      if (!room) {
        throw new NotFoundException(`Room with ID ${rid} not found`);
      }
      if (room.roomStatus === 'MAINTENANCE') {
        throw new BadRequestException(`Room ${room.roomNumber} is currently under maintenance and cannot be reserved`);
      }
      return room;
    });

    const checkIn = new Date(dto.checkInDate);
    const checkOut = new Date(dto.expectedCheckOutDate);

    if (checkOut <= checkIn) {
      throw new BadRequestException('Expected checkout date must be after check-in date');
    }

    const diffDays = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
    const numberOfNights = dto.numberOfNights || Math.max(1, diffDays);
    const isMultiRoom = targetRooms.length > 1;
    const totalAdvance = Number(dto.advanceAmount || 0);
    const totalPaise = Math.round(totalAdvance * 100);
    const perRoomPaise = Math.floor(totalPaise / targetRooms.length);
    const remainderPaise = totalPaise - perRoomPaise * targetRooms.length;

    let currentRoomLabel = targetRooms[0]?.roomNumber || '';

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const bookingNumbers = await this.generateBookingNumbers(targetRooms.length, tx);
        const groupCode = isMultiRoom ? await this.generateGroupCode(tx) : null;
        const cleanUserNotes = dto.notes?.trim() || '';
        const storedNotes = groupCode
          ? `[RES_GROUP:${groupCode}]${cleanUserNotes ? ` ${cleanUserNotes}` : ''}`
          : dto.notes;

        const createdBookings: any[] = [];
        const timestampSeed = Date.now().toString().slice(-6);

        for (let i = 0; i < targetRooms.length; i++) {
          const room = targetRooms[i];
          currentRoomLabel = room.roomNumber;

          const roomRate =
            dto.roomRates?.[room.id] !== undefined
              ? Number(dto.roomRates[room.id])
              : !isMultiRoom && dto.roomRatePerNight !== undefined
              ? Number(dto.roomRatePerNight)
              : Number(room.pricePerNight);

          const roomAdvance =
            totalAdvance > 0
              ? (perRoomPaise + (i === 0 ? remainderPaise : 0)) / 100
              : 0;

          const booking = await tx.booking.create({
            data: {
              bookingNumber: bookingNumbers[i],
              primaryGuestId: dto.primaryGuestId,
              roomId: room.id,
              bookingStatus: 'RESERVED',
              checkInDate: checkIn,
              checkInTime: dto.checkInTime || '12:00 PM',
              expectedCheckOutDate: checkOut,
              expectedCheckOutTime: dto.expectedCheckOutTime || '11:00 AM',
              numberOfNights,
              numberOfGuests: dto.numberOfGuests || 1,
              roomRatePerNight: roomRate,
              advanceAmount: roomAdvance,
              notes: storedNotes,
            },
            include: {
              primaryGuest: true,
              room: { include: { roomType: true } },
            },
          });

          if (dto.coGuestIds && dto.coGuestIds.length > 0) {
            for (const coGuestId of dto.coGuestIds) {
              if (coGuestId !== dto.primaryGuestId) {
                await tx.bookingGuest.create({
                  data: {
                    bookingId: booking.id,
                    guestId: coGuestId,
                    isPrimaryGuest: false,
                  },
                });
              }
            }
          }

          if (roomAdvance > 0) {
            const paymentRef = `PAY-ADV-${timestampSeed}-${i + 1}`;
            await tx.payment.create({
              data: {
                paymentReference: paymentRef,
                bookingId: booking.id,
                paymentType: 'ADVANCE',
                paymentMethod: dto.advancePaymentMethod || 'CASH',
                amount: roomAdvance,
                paymentDate: new Date(),
                paymentStatus: 'COMPLETED',
                notes: groupCode
                  ? `Advance payment for group reservation ${groupCode} (${booking.bookingNumber})`
                  : `Advance payment for booking ${booking.bookingNumber}`,
              },
            });
          }

          await tx.auditLog.create({
            data: {
              entityType: 'BOOKING',
              entityId: booking.id,
              action: 'CREATE',
              newValues: booking as any,
              description: groupCode
                ? `Created group reservation ${groupCode} (${booking.bookingNumber}) for ${primaryGuest.fullName} in room ${room.roomNumber}`
                : `Created booking ${booking.bookingNumber} for ${primaryGuest.fullName} in room ${room.roomNumber}`,
            },
          });

          createdBookings.push(booking);
        }

        if (!isMultiRoom) {
          return createdBookings[0];
        }

        return {
          ...createdBookings[0],
          groupCode,
          totalRooms: createdBookings.length,
          bookings: createdBookings,
        };
      });

      return result;
    } catch (err: any) {
      if (err.message && (err.message.includes('no_overlapping_active_bookings') || err.message.includes('23P01'))) {
        throw new ConflictException(
          `Room ${currentRoomLabel} is already reserved or occupied for the requested dates (${dto.checkInDate} to ${dto.expectedCheckOutDate}).`,
        );
      }
      if (err.message && err.message.includes('Cannot allocate room')) {
        throw new BadRequestException(`Room ${currentRoomLabel} is under maintenance and cannot be allocated.`);
      }
      throw err;
    }
  }

  async update(id: string, dto: UpdateBookingDto) {
    const existing = await this.prisma.booking.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }

    if (existing.bookingStatus === 'CHECKED_OUT' || existing.bookingStatus === 'CANCELLED') {
      throw new BadRequestException(`Cannot modify booking with status ${existing.bookingStatus}`);
    }

    try {
      const updated = await this.prisma.booking.update({
        where: { id },
        data: {
          ...(dto.primaryGuestId !== undefined && { primaryGuestId: dto.primaryGuestId }),
          ...(dto.roomId !== undefined && { roomId: dto.roomId }),
          ...(dto.checkInDate !== undefined && { checkInDate: new Date(dto.checkInDate) }),
          ...(dto.checkInTime !== undefined && { checkInTime: dto.checkInTime }),
          ...(dto.expectedCheckOutDate !== undefined && { expectedCheckOutDate: new Date(dto.expectedCheckOutDate) }),
          ...(dto.expectedCheckOutTime !== undefined && { expectedCheckOutTime: dto.expectedCheckOutTime }),
          ...(dto.numberOfNights !== undefined && { numberOfNights: dto.numberOfNights }),
          ...(dto.numberOfGuests !== undefined && { numberOfGuests: dto.numberOfGuests }),
          ...(dto.roomRatePerNight !== undefined && { roomRatePerNight: dto.roomRatePerNight }),
          ...(dto.notes !== undefined && { notes: dto.notes }),
        },
        include: {
          primaryGuest: true,
          room: { include: { roomType: true } },
        },
      });

      // Audit Log
      await this.prisma.auditLog.create({
        data: {
          entityType: 'BOOKING',
          entityId: id,
          action: 'UPDATE',
          previousValues: existing as any,
          newValues: updated as any,
          description: `Updated booking ${updated.bookingNumber}`,
        },
      });

      return updated;
    } catch (err: any) {
      if (err.message && (err.message.includes('no_overlapping_active_bookings') || err.message.includes('23P01'))) {
        throw new ConflictException('Room has a conflicting reservation or stay during these dates.');
      }
      throw err;
    }
  }

  async cancel(id: string, dto?: CancelBookingDto | string) {
    const options: CancelBookingDto = typeof dto === 'string' ? { reason: dto } : dto || {};
    const reason = options.reason;

    const existing = await this.prisma.booking.findUnique({
      where: { id },
      include: { room: true },
    });
    if (!existing) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }

    const groupCode = this.extractGroupCode(existing.notes);

    let candidateBookings: any[] = [existing];
    if (groupCode) {
      const siblings = await this.prisma.booking.findMany({
        where: { notes: { contains: `[RES_GROUP:${groupCode}]` } },
        include: { room: true },
      });
      candidateBookings = this.sortRoomsNumerically(siblings);
    }

    const reservedInGroup = candidateBookings.filter((b) => b.bookingStatus === 'RESERVED');

    let toCancel: any[] = [];
    if (options.bookingIds && options.bookingIds.length > 0) {
      const requestedSet = new Set(options.bookingIds);
      toCancel = candidateBookings.filter((b) => requestedSet.has(b.id));
      if (toCancel.length !== requestedSet.size) {
        throw new BadRequestException('One or more selected bookings do not belong to this reservation');
      }
      const nonReserved = toCancel.filter((b) => b.bookingStatus !== 'RESERVED');
      if (nonReserved.length > 0) {
        throw new BadRequestException(
          `Only RESERVED rooms can be cancelled (Room ${nonReserved[0].room?.roomNumber} is ${nonReserved[0].bookingStatus})`,
        );
      }
    } else if (options.cancelCount !== undefined) {
      if (reservedInGroup.length === 0) {
        throw new BadRequestException('No RESERVED rooms left to cancel in this reservation');
      }
      if (options.cancelCount > reservedInGroup.length) {
        throw new BadRequestException(
          `Cannot cancel ${options.cancelCount} rooms; only ${reservedInGroup.length} reserved room(s) available`,
        );
      }
      toCancel = reservedInGroup.slice(0, options.cancelCount);
    } else {
      if (existing.bookingStatus !== 'RESERVED') {
        throw new BadRequestException(
          `Only RESERVED bookings can be cancelled. Current status: ${existing.bookingStatus}`,
        );
      }
      toCancel = [existing];
    }

    const updatedBookings = await this.prisma.$transaction(async (tx) => {
      const results: any[] = [];
      for (const b of toCancel) {
        const updated = await tx.booking.update({
          where: { id: b.id },
          data: {
            bookingStatus: 'CANCELLED',
            notes: reason ? `${b.notes || ''} [Cancelled: ${reason}]`.trim() : b.notes,
          },
          include: { room: { include: { roomType: true } } },
        });

        await tx.auditLog.create({
          data: {
            entityType: 'BOOKING',
            entityId: b.id,
            action: 'CANCEL',
            previousValues: b as any,
            newValues: updated as any,
            description: groupCode
              ? `Cancelled Room ${b.room?.roomNumber || ''} in group ${groupCode} (${b.bookingNumber}): ${reason || 'No reason provided'}`
              : `Cancelled booking ${b.bookingNumber}: ${reason || 'No reason provided'}`,
          },
        });

        results.push(updated);
      }
      return results;
    });

    const cancelledIds = new Set(updatedBookings.map((u) => u.id));
    const remainingReserved = reservedInGroup.filter((b) => !cancelledIds.has(b.id));

    return {
      ...updatedBookings[0],
      cancelledCount: updatedBookings.length,
      cancelledRooms: updatedBookings.map((u) => u.room?.roomNumber).filter(Boolean),
      remainingReservedCount: remainingReserved.length,
      remainingReservedRooms: remainingReserved.map((r) => r.room?.roomNumber).filter(Boolean),
      cancelledBookings: updatedBookings,
    };
  }

  async getHistory(monthParam?: string, yearParam?: string) {
    const now = new Date();
    let month = now.getMonth() + 1;
    let year = now.getFullYear();

    if (monthParam) {
      const parsedMonth = parseInt(monthParam, 10);
      if (parsedMonth >= 1 && parsedMonth <= 12) {
        month = parsedMonth;
      }
    }
    if (yearParam) {
      year = parseInt(yearParam, 10) || year;
    }

    const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);

    // 1. Fetch active bookings for this month
    const activeBookings = await this.prisma.booking.findMany({
      where: {
        OR: [
          { createdAt: { gte: startDate, lte: endDate } },
          { checkInDate: { gte: startDate, lte: endDate } },
        ],
      },
      include: {
        primaryGuest: true,
        room: { include: { roomType: true } },
        bookingGuests: { include: { guest: true } },
        payments: true,
        invoices: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const enrichedActive = activeBookings.map((b) => ({
      id: b.id,
      bookingNumber: b.bookingNumber,
      primaryGuestId: b.primaryGuestId,
      primaryGuest: b.primaryGuest,
      roomId: b.roomId,
      room: b.room,
      bookingStatus: b.bookingStatus,
      checkInDate: b.checkInDate,
      checkInTime: b.checkInTime,
      expectedCheckOutDate: b.expectedCheckOutDate,
      expectedCheckOutTime: b.expectedCheckOutTime,
      actualCheckInDate: b.actualCheckInAt,
      actualCheckOutDate: b.actualCheckOutAt,
      numberOfNights: b.numberOfNights,
      numberOfGuests: b.numberOfGuests,
      roomRatePerNight: Number(b.roomRatePerNight),
      advanceAmount: Number(b.advanceAmount || 0),
      totalCharges: Number(b.roomRatePerNight) * b.numberOfNights,
      notes: b.notes,
      isActive: true,
      isDeleted: false,
      status: 'ACTIVE',
      payments: b.payments,
      invoices: b.invoices,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    }));

    // 2. Fetch deleted booking logs from AuditLog for this month
    const deleteLogs = await this.prisma.auditLog.findMany({
      where: {
        entityType: 'BOOKING',
        action: 'DELETE',
        changedAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: { changedAt: 'desc' },
    });

    const deletedBookings = deleteLogs.map((log) => {
      const prev = (log.previousValues || {}) as any;
      return {
        id: log.entityId || prev.id || `archived-booking-${log.id}`,
        bookingNumber: prev.bookingNumber || 'ARCHIVED-BKG',
        primaryGuestId: prev.primaryGuestId || '',
        primaryGuest: prev.primaryGuest || {
          fullName: prev.guestFullName || 'Deleted / Archived Guest',
          mobileNumber: prev.guestMobileNumber || '',
        },
        roomId: prev.roomId || '',
        room: prev.room || {
          roomNumber: prev.roomNumber || 'N/A',
          roomType: { name: prev.roomTypeName || 'Room' },
        },
        bookingStatus: prev.bookingStatus || 'CANCELLED',
        checkInDate: prev.checkInDate || log.changedAt,
        checkInTime: prev.checkInTime || '12:00 PM',
        expectedCheckOutDate: prev.expectedCheckOutDate || log.changedAt,
        expectedCheckOutTime: prev.expectedCheckOutTime || '11:00 AM',
        actualCheckInDate: prev.actualCheckInDate || null,
        actualCheckOutDate: prev.actualCheckOutDate || null,
        numberOfNights: prev.numberOfNights || 1,
        numberOfGuests: prev.numberOfGuests || 1,
        roomRatePerNight: Number(prev.roomRatePerNight || 0),
        advanceAmount: Number(prev.advanceAmount || 0),
        totalCharges: Number(prev.totalCharges || 0),
        notes: prev.notes || '',
        isActive: false,
        isDeleted: true,
        status: 'DELETED',
        createdAt: prev.createdAt || log.changedAt,
        deletedAt: log.changedAt,
      };
    });

    // 3. Combine both lists sorted by registration / creation date descending
    const allHistory = [...enrichedActive, ...deletedBookings].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return {
      month,
      year,
      monthName: startDate.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      totalCount: allHistory.length,
      activeCount: enrichedActive.length,
      deletedCount: deletedBookings.length,
      items: allHistory,
    };
  }

  async remove(id: string, scope?: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        primaryGuest: true,
        room: { include: { roomType: true } },
        bookingGuests: { include: { guest: true } },
        bookingItems: true,
        payments: true,
        invoices: true,
      },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }

    const groupCode = this.extractGroupCode(booking.notes);
    let targets = [booking];
    if (scope === 'group' && groupCode) {
      const siblings = await this.prisma.booking.findMany({
        where: { notes: { contains: `[RES_GROUP:${groupCode}]` } },
        include: {
          primaryGuest: true,
          room: { include: { roomType: true } },
          bookingGuests: { include: { guest: true } },
          bookingItems: true,
          payments: true,
          invoices: true,
        },
      });
      if (siblings.length > 0) {
        targets = siblings;
      }
    }

    const targetIds = targets.map((t) => t.id);
    const checkedInRoomIds = Array.from(
      new Set(
        targets
          .filter((t) => t.bookingStatus === 'CHECKED_IN' && t.roomId)
          .map((t) => t.roomId),
      ),
    );

    // 1. Create audit log snapshot for permanent booking history preservation
    for (const target of targets) {
      await this.prisma.auditLog.create({
        data: {
          entityType: 'BOOKING',
          entityId: target.id,
          action: 'DELETE',
          previousValues: {
            ...target,
            guestFullName: target.primaryGuest?.fullName,
            guestMobileNumber: target.primaryGuest?.mobileNumber,
            roomNumber: target.room?.roomNumber,
            roomTypeName: target.room?.roomType?.name,
            deletedAt: new Date().toISOString(),
          } as any,
          description: `Deleted booking ${target.bookingNumber} (${target.primaryGuest?.fullName}, Room ${target.room?.roomNumber}) from active records. Complete dossier preserved in history.`,
        },
      });
    }

    // 2. Safely clean up in isolated transaction with trigger bypass
    await this.prisma.$transaction(async (tx) => {
      // Bypass primary-guest deletion trigger cleanly for this transaction without ALTER TABLE (avoids 25P02 abort)
      await tx.$executeRawUnsafe(`SET LOCAL hotel.allow_guest_delete = 'on'`);

      await tx.payment.deleteMany({
        where: { bookingId: { in: targetIds } },
      });

      await tx.invoice.deleteMany({
        where: { bookingId: { in: targetIds } },
      });

      await tx.bookingItem.deleteMany({
        where: { bookingId: { in: targetIds } },
      });

      await tx.bookingGuest.deleteMany({
        where: { bookingId: { in: targetIds } },
      });

      await tx.booking.deleteMany({
        where: { id: { in: targetIds } },
      });

      if (checkedInRoomIds.length > 0) {
        await tx.room.updateMany({
          where: { id: { in: checkedInRoomIds }, roomStatus: 'OCCUPIED' },
          data: { roomStatus: 'AVAILABLE' },
        });
      }
    });

    return {
      success: true,
      message:
        targets.length > 1
          ? `Group reservation ${groupCode} (${targets.length} rooms for ${booking.primaryGuest?.fullName}) deleted from active database and archived in history.`
          : `Reservation ${booking.bookingNumber} (${booking.primaryGuest?.fullName}) deleted from active database and archived in history.`,
      bookingNumber: booking.bookingNumber,
    };
  }
}
