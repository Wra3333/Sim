const { invoke } = require('./setup');
// tests/equipment.test.js
const { Equipment, Lesson, Repair } = require('../src/models');
const equipmentService = require('../src/services/equipment.service');

describe('Equipment Service Tests', () => {
  
  describe('CREATE', () => {
    it('should create equipment successfully', async () => {
      const params = {
        inventory_number: 'TEST-EQ-001',
        inventory_name: 'Тестовое оборудование',
        name: 'Test Device 1',
        year_of_release: 2024,
        description: 'Тестовое описание',
        purchase_basis: 'Тестовая закупка',
        working_status: 'Исправен',
        write_off_status: 'На балансе'
      };

      const result = await invoke(equipmentService.actions.create, { params });

      expect(result).toBeDefined();
      expect(result.inventory_number).toBe('TEST-EQ-001');
      expect(result.working_status).toBe('Исправен');
      expect(result.id).toBeDefined();
    });

    it('should throw error if inventory_number already exists', async () => {
      await invoke(equipmentService.actions.create, {
        params: {
          inventory_number: 'TEST-EQ-002',
          inventory_name: 'Первое',
          name: 'First',
          year_of_release: 2024,
          purchase_basis: 'Тест'
        }
      });

      await expect(
        invoke(equipmentService.actions.create, {
          params: {
            inventory_number: 'TEST-EQ-002',
            inventory_name: 'Второе',
            name: 'Second',
            year_of_release: 2024,
            purchase_basis: 'Тест'
          }
        })
      ).rejects.toThrow('уже существует');
    });

    it('should validate photo format', async () => {
      const result = await invoke(equipmentService.actions.create, {
        params: {
          inventory_number: 'TEST-EQ-003',
          inventory_name: 'С фото',
          name: 'With Photo',
          year_of_release: 2024,
          purchase_basis: 'Тест',
          photo: 'image.jpg'
        }
      });

      expect(result.photo).toBe('image.jpg');
    });

    it('should reject invalid photo format', async () => {
      await expect(
        invoke(equipmentService.actions.create, {
          params: {
            inventory_number: 'TEST-EQ-004',
            inventory_name: 'Плохое фото',
            name: 'Bad Photo',
            year_of_release: 2024,
            purchase_basis: 'Тест',
            photo: 'image.exe'
          }
        })
      ).rejects.toThrow('Неподдерживаемый формат фото');
    });

    it('should set default statuses', async () => {
      const result = await invoke(equipmentService.actions.create, {
        params: {
          inventory_number: 'TEST-EQ-005',
          inventory_name: 'С значениями по умолчанию',
          name: 'Default',
          year_of_release: 2024,
          purchase_basis: 'Тест'
        }
      });

      expect(result.working_status).toBe('Исправен');
      expect(result.write_off_status).toBe('На балансе');
    });
  });

  describe('LIST', () => {
    beforeEach(async () => {
      await Equipment.bulkCreate([
        {
          inventory_number: 'LIST-001',
          inventory_name: 'Список 1',
          name: 'List 1',
          year_of_release: 2024,
          purchase_basis: 'Тест',
          working_status: 'Исправен'
        },
        {
          inventory_number: 'LIST-002',
          inventory_name: 'Список 2',
          name: 'List 2',
          year_of_release: 2024,
          purchase_basis: 'Тест',
          working_status: 'В ремонте'
        },
        {
          inventory_number: 'LIST-003',
          inventory_name: 'Список 3',
          name: 'List 3',
          year_of_release: 2024,
          purchase_basis: 'Тест',
          working_status: 'Требует ремонта'
        }
      ]);
    });

    it('should list all equipment', async () => {
      const result = await invoke(equipmentService.actions.list, { params: {} });
      expect(result.length).toBeGreaterThanOrEqual(3);
    });

    it('paginates filtered equipment in stable order and counts archived items separately', async () => {
      await Equipment.update({ is_archived: true }, { where: { inventory_number: 'LIST-002' } });
      const params = { search: 'list-', archived: false, limit: 1 };
      const first = await invoke(equipmentService.actions.query, { params: { ...params, page: 1 } });
      const second = await invoke(equipmentService.actions.query, { params: { ...params, page: 2 } });
      expect(first.total).toBe(2);
      expect(first.archivedCount).toBe(1);
      expect(first.items.map(item => item.inventory_number)).toEqual(['LIST-001']);
      expect(second.items.map(item => item.inventory_number)).toEqual(['LIST-003']);
    });

    it('should filter by working_status', async () => {
      const result = await invoke(equipmentService.actions.list, {
        params: { working_status: 'Исправен' }
      });
      expect(result.every(e => e.working_status === 'Исправен')).toBe(true);
    });

    it('should filter by write_off_status', async () => {
      const result = await invoke(equipmentService.actions.list, {
        params: { write_off_status: 'На балансе' }
      });
      expect(result.every(e => e.write_off_status === 'На балансе')).toBe(true);
    });

    it('should search by inventory_number', async () => {
      const result = await invoke(equipmentService.actions.list, {
        params: { search: 'LIST-001' }
      });
      expect(result.length).toBe(1);
      expect(result[0].inventory_number).toBe('LIST-001');
    });

    it('should search by name', async () => {
      const result = await invoke(equipmentService.actions.list, {
        params: { search: 'List 2' }
      });
      expect(result.length).toBe(1);
      expect(result[0].name).toBe('List 2');
    });
  });

  describe('GET', () => {
    let testEquipment;

    beforeEach(async () => {
      testEquipment = await Equipment.create({
        inventory_number: 'GET-001',
        inventory_name: 'Для получения',
        name: 'Get Me',
        year_of_release: 2024,
        purchase_basis: 'Тест'
      });
    });

    it('should get equipment by id', async () => {
      const result = await invoke(equipmentService.actions.get, {
        params: { id: testEquipment.id }
      });

      expect(result).toBeDefined();
      expect(result.id).toBe(testEquipment.id);
      expect(result.inventory_number).toBe('GET-001');
    });

    it('should throw error if equipment not found', async () => {
      await expect(
        invoke(equipmentService.actions.get, {
          params: { id: 99999 }
        })
      ).rejects.toThrow('Оборудование не найдено');
    });
  });

  describe('UPDATE', () => {
    let testEquipment;

    beforeEach(async () => {
      testEquipment = await Equipment.create({
        inventory_number: 'UPDATE-001',
        inventory_name: 'Для обновления',
        name: 'Update Me',
        year_of_release: 2024,
        purchase_basis: 'Тест',
        working_status: 'Исправен'
      });
    });

    it('should update equipment successfully', async () => {
      const result = await invoke(equipmentService.actions.update, {
        params: {
          id: testEquipment.id,
          name: 'Обновленное название',
          description: 'Новое описание'
        }
      });

      expect(result.name).toBe('Обновленное название');
      expect(result.description).toBe('Новое описание');
    });

    it('should update working_status', async () => {
      const result = await invoke(equipmentService.actions.update, {
        params: {
          id: testEquipment.id,
          working_status: 'В ремонте'
        }
      });

      expect(result.working_status).toBe('В ремонте');
    });

    it('should prevent update to "Исправен" if has active repairs', async () => {
      await Repair.create({
        equipment_id: testEquipment.id,
        detection_date: new Date(),
        nature_of_malfunction: 'Тест поломки',
        detected_by: 'Тестер',
        is_resolved: false
      });

      await expect(
        invoke(equipmentService.actions.update, {
          params: {
            id: testEquipment.id,
            working_status: 'Исправен'
          }
        })
      ).rejects.toThrow('активных заявок');
    });

    it('should throw error if equipment not found', async () => {
      await expect(
        invoke(equipmentService.actions.update, {
          params: {
            id: 99999,
            name: 'Несуществующий'
          }
        })
      ).rejects.toThrow('Оборудование не найдено');
    });
  });

  describe('DELETE', () => {
    it('should archive equipment without deleting it', async () => {
      const equipment = await Equipment.create({
        inventory_number: 'DELETE-001',
        inventory_name: 'Для удаления',
        name: 'Delete Me',
        year_of_release: 2024,
        purchase_basis: 'Тест'
      });

      const result = await invoke(equipmentService.actions.delete, {
        params: { id: equipment.id }
      });

      expect(result.success).toBe(true);

      const archived = await Equipment.findByPk(equipment.id);
      expect(archived.is_archived).toBe(true);
      expect(archived.archived_at).toBeInstanceOf(Date);
    });

    it('should prevent permanent deletion when equipment is used in a lesson', async () => {
      const equipment = await Equipment.create({
        inventory_number: 'DELETE-002',
        inventory_name: 'С заявками',
        name: 'With Repairs',
        year_of_release: 2024,
        purchase_basis: 'Тест'
      });

      await Lesson.create({
        title: 'Занятие с оборудованием',
        students_count: 1,
        date: '2026-09-20',
        start_time: '10:00:00',
        end_time: '11:00:00',
        equipment_list: [{ equipment_id: equipment.id, quantity: 1 }]
      });

      await expect(
        invoke(equipmentService.actions.deletePermanent, {
          params: { id: equipment.id }
        })
      ).rejects.toThrow('используется в 1 занятиях');
    });

    it('should throw error if equipment not found', async () => {
      await expect(
        invoke(equipmentService.actions.delete, {
          params: { id: 99999 }
        })
      ).rejects.toThrow('Оборудование не найдено');
    });
  });

  describe('ARCHIVE PROBLEMATIC EQUIPMENT', () => {
    beforeEach(async () => {
      await Equipment.bulkCreate([
        {
          inventory_number: 'VAL-001',
          inventory_name: 'Исправен',
          name: 'Working',
          year_of_release: 2024,
          purchase_basis: 'Тест',
          working_status: 'Исправен'
        },
        {
          inventory_number: 'VAL-002',
          inventory_name: 'В ремонте',
          name: 'In Repair',
          year_of_release: 2024,
          purchase_basis: 'Тест',
          working_status: 'В ремонте'
        },
        {
          inventory_number: 'VAL-003',
          inventory_name: 'Требует ремонта',
          name: 'Needs Repair',
          year_of_release: 2024,
          purchase_basis: 'Тест',
          working_status: 'Требует ремонта'
        }
      ]);
    });

    it('should archive only problematic equipment', async () => {
      const result = await invoke(equipmentService.actions.archiveProblematics, { params: {} });
      const items = await Equipment.findAll({ order: [['inventory_number', 'ASC']] });

      expect(result.archivedCount).toBe(2);
      expect(items.map(item => item.is_archived)).toEqual([false, true, true]);
    });
  });
});
