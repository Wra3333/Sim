const actions = {
  "worktime.exportReport": "Выгрузка отчёта",
  "backups.import": "Загрузка резервной копии",
  "backups.download": "Скачивание копии из истории",
  "backups.remove": "Удаление резервной копии",
  "backups.restore": "Восстановление базы из резервной копии",
  "backups.configure": "Изменение расписания резервных копий",
  "backups.latest": "Скачивание резервной копии",
  "equipment.downloadAdditionalFile": "Скачивание файла оборудования",
  "backups.create": "Создание резервной копии",
  "logs.cleanup": "Очистка старых записей журнала",
  "auth.login": "Вход в систему",
  "auth.logout": "Выход из системы",
  "auth.register": "Регистрация пользователя",
  "auth.update": "Редактирование пользователя",
  "auth.delete": "Удаление пользователя",
  "auth.toggleActive": "Изменение активности пользователя",
  "auth.changePassword": "Смена пароля",
  "auth.resetPassword": "Сброс пароля",
  "equipment.create": "Создание оборудования",
  "equipment.update": "Редактирование оборудования",
  "equipment.delete": "Архивация оборудования",
  "equipment.deletePermanent": "Удаление оборудования навсегда",
  "equipment.restore": "Восстановление оборудования",
  "equipment.archiveProblematics": "Архивация проблемного оборудования",
  "equipment.updateTags": "Изменение тегов",
  "equipment.uploadPhoto": "Добавление фотографии",
  "equipment.deletePhoto": "Удаление фотографии",
  "equipment.uploadAdditionalFiles": "Добавление файлов",
  "equipment.deleteAdditionalFile": "Удаление файла",
  "equipment.importExcel": "Импорт оборудования из Excel",
  "equipment.exportExcel": "Экспорт оборудования в Excel",
  "lessons.create": "Создание занятия",
  "lessons.update": "Редактирование занятия",
  "lessons.complete": "Проведение занятия",
  "lessons.cancel": "Отмена занятия",
  "lessons.delete": "Удаление занятия",
  "templates.create": "Создание шаблона",
  "templates.update": "Редактирование шаблона",
  "templates.delete": "Удаление шаблона",
  "templates.syncLessons": "Синхронизация шаблона с занятиями",
  "templates.addEquipment": "Добавление оборудования в шаблон",
  "templates.removeEquipment": "Удаление оборудования из шаблона",
  "repairs.create": "Регистрация неисправности",
  "repairs.update": "Редактирование неисправности",
  "repairs.resolve": "Закрытие неисправности",
  "repairs.updateResolvedBy": "Изменение ответственного за закрытие",
  "repairs.delete": "Удаление неисправности",
  "worktime.create": "Регистрация времени работы"
};

const getActionLabel = (actionName, serviceName) => {
  const cleanAction = actionName.includes('.') ? actionName.split('.')[1] : actionName;
  
  const actionMap = {
    'login': 'Вход в систему',
    'logout': 'Выход из системы',
    'register': 'Регистрация пользователя',
    'change_password': 'Смена пароля',
    'refresh': 'Обновление токена',
    
    'create': serviceName === 'equipment' ? 'Создание оборудования' : 
               serviceName === 'lessons' ? 'Создание занятия' :
               serviceName === 'templates' ? 'Создание шаблона' :
               serviceName === 'repairs' ? 'Создание заявки на ремонт' :
               serviceName === 'worktime' ? 'Создание записи времени работы' : 'Создание',
               
    'update': serviceName === 'equipment' ? 'Обновление оборудования' :
              serviceName === 'lessons' ? 'Обновление занятия' :
              serviceName === 'templates' ? 'Обновление шаблона' :
              serviceName === 'repairs' ? 'Обновление заявки на ремонт' :
              serviceName === 'worktime' ? 'Обновление записи времени работы' : 'Обновление',
              
    'delete': serviceName === 'equipment' ? 'Удаление оборудования' :
              serviceName === 'lessons' ? 'Удаление занятия' :
              serviceName === 'templates' ? 'Удаление шаблона' :
              serviceName === 'repairs' ? 'Удаление заявки на ремонт' :
              serviceName === 'worktime' ? 'Удаление записи времени работы' : 'Удаление',
              
    'remove': serviceName === 'equipment' ? 'Удаление оборудования' :
              serviceName === 'lessons' ? 'Удаление занятия' :
              serviceName === 'templates' ? 'Удаление шаблона' :
              serviceName === 'repairs' ? 'Удаление заявки на ремонт' :
              serviceName === 'worktime' ? 'Удаление записи времени работы' : 'Удаление',
              
    'destroy': serviceName === 'equipment' ? 'Удаление оборудования' :
               serviceName === 'lessons' ? 'Удаление занятия' :
               serviceName === 'templates' ? 'Удаление шаблона' :
               serviceName === 'repairs' ? 'Удаление заявки на ремонт' :
               serviceName === 'worktime' ? 'Удаление записи времени работы' : 'Удаление',
               
    'import': serviceName === 'equipment' ? 'Импорт оборудования' : 'Импорт',
    'importExcel': serviceName === 'equipment' ? 'Импорт оборудования из Excel' : 'Импорт из Excel',
    'export': serviceName === 'equipment' ? 'Экспорт оборудования' : 'Экспорт',
    'exportExcel': serviceName === 'equipment' ? 'Экспорт оборудования в Excel' : 'Экспорт в Excel',
    'upload_photo': serviceName === 'equipment' ? 'Загрузка фото оборудования' : 'Загрузка фото',
    'delete_photo': serviceName === 'equipment' ? 'Удаление фото оборудования' : 'Удаление фото',
    'complete': serviceName === 'lessons' ? 'Завершение занятия' : 'Завершение',
    'sync': serviceName === 'templates' ? 'Синхронизация шаблона' : 'Синхронизация',
    'add_equipment': serviceName === 'templates' ? 'Добавление оборудования в шаблон' : 'Добавление оборудования',
    'remove_equipment': serviceName === 'templates' ? 'Удаление оборудования из шаблона' : 'Удаление оборудования',
    'resolve': serviceName === 'repairs' ? 'Закрытие заявки на ремонт' : 'Закрытие заявки',
  };

  return actionMap[cleanAction] || cleanAction;
};

module.exports = { actions, getActionLabel };
