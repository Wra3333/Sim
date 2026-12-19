import { ref } from 'vue'
import { equipmentApi } from '../api'
import { useToastStore } from '../stores/toastStore'

export function useEquipmentExcel(refresh, filters = () => ({})) {
  const toast = useToastStore()
  const fileInput = ref(null);
  const exportModalOpen = ref(false);

  const exportFields = ref([
    'inventory_number', 'inventory_name', 'name', 'year_of_release',
    'description', 'purchase_basis', 'working_status', 'write_off_status',
    'photo', 'price', 'country', 'manufacturer', 'original_name', 'realism_class'
  ]);

  const exportFieldLabels = {
    inventory_number: 'Инвентарный номер',
    inventory_name: 'Инвентарное наименование',
    name: 'Название',
    year_of_release: 'Год закупки',
    description: 'Краткое описание',
    purchase_basis: 'Основание закупки',
    working_status: 'Состояние',
    write_off_status: 'Статус списания',
    photo: 'Фото',
    price: 'Стоимость (₽)',
    country: 'Страна',
    manufacturer: 'Производитель',
    original_name: 'Оригинальное название',
    realism_class: 'Класс реалистичности'
  };

  const handleImportExcel = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await equipmentApi.importExcel(formData);
      if (response.data.success) {
        toast.success(`Импортировано: ${response.data.createdCount} шт.`);
        const issues = [...(response.data.errors || []), ...(response.data.warnings || [])]
        if (issues.length) toast.warning('Замечаний при импорте: ' + issues.length + '. ' + issues[0].message)
        await refresh();
      } else {
        toast.error(response.data.errors?.map(e => e.message).join('\n'));
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Ошибка импорта');
    }
  };

  const closeExportModal = () => { exportModalOpen.value = false; };

  const handleExportExcel = async (selectedFields) => {
    try {
      if (!selectedFields || selectedFields.length === 0) {
        toast.error('Пожалуйста, выберите хотя бы одно поле');
        return;
      }

      const response = await equipmentApi.exportExcel(selectedFields, undefined, filters());

      const binaryString = atob(response.data.data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = response.data.filename || 'equipment_export.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      if (response.data.missingPhotos?.length) toast.warning('Не удалось вложить фото: ' + response.data.missingPhotos.join(', '))
      else toast.success('Экспорт успешен');
      closeExportModal();
    } catch (error) {
      console.error('Ошибка экспорта:', error);
      toast.error(error?.response?.data?.message || 'Ошибка экспорта');
    }
  };

  return { fileInput, exportModalOpen, exportFields, exportFieldLabels, handleImportExcel, closeExportModal, handleExportExcel }
}
