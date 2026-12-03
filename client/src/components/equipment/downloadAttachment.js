import api from '../../api';
import { useToastStore } from '../../stores/toastStore';

export async function downloadAttachment(equipmentId, file) {
  const toast = useToastStore();
  try {
    const { data } = await api.post('/equipment/' + equipmentId + '/additional-file/' + file.id + '/download', {}, { responseType: 'blob' });
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.original_name || 'Вложение';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    toast.error('Не удалось скачать вложение');
  }
}
