import { Activity, ActivityType, RepeatFrequency } from '../types';

const DB_NAME = 'AIPlannerDB';
const DB_VERSION = 1;
const STORE_NAME = 'activities';

let dbPromise: Promise<IDBDatabase> | null = null;

const initialActivities: Activity[] = [
    {
      id: '1',
      title: 'Morning Stand-up Meeting',
      type: ActivityType.Activity,
      date: new Date(new Date().setDate(new Date().getDate() - 3)).toISOString().split('T')[0], // started 3 days ago
      startTime: '09:00',
      endTime: '09:30',
      duration: 30,
      subtasks: [],
      repetition: { frequency: RepeatFrequency.Weekdays },
      completed: false,
      priority: 'medium',
    },
    {
      id: '2',
      title: 'Develop new feature',
      type: ActivityType.Task,
      date: new Date().toISOString().split('T')[0],
      startTime: '10:00',
      endTime: '12:00',
      duration: 120,
      subtasks: [
        { id: 's1', title: 'Design UI mockups', completed: true },
        { id: 's2', title: 'Implement frontend logic', completed: false },
      ],
      repetition: { frequency: RepeatFrequency.None },
      completed: false,
      priority: 'high',
      deadline: new Date(new Date().setDate(new Date().getDate() + 2)).toISOString().split('T')[0], // due in 2 days
    },
    {
        id: '3',
        title: 'Review PRs',
        description: 'Check team pull requests on GitHub.',
        type: ActivityType.Task,
        duration: 45,
        subtasks: [],
        repetition: { frequency: RepeatFrequency.None },
        completed: false,
        priority: 'medium',
    },
    {
        id: '4',
        title: 'Call the doctor\'s office',
        description: 'Reschedule appointment.',
        type: ActivityType.Reminder,
        duration: 10,
        subtasks: [],
        repetition: { frequency: RepeatFrequency.None },
        completed: false,
        priority: 'low',
    },
];

export const initDB = (): Promise<IDBDatabase> => {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('Database error:', request.error);
      dbPromise = null; // Reset on error to allow retrying
      reject('Error opening database');
    };

    request.onsuccess = (event) => {
       const db = request.result;
        db.onclose = () => {
            console.log('Database connection closed.');
            dbPromise = null; // Allow re-initialization if connection is closed
        };
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        initialActivities.forEach(activity => {
          store.add(activity);
        });
      }
    };
  });

  return dbPromise;
};

export const getAllActivities = (): Promise<Activity[]> => {
  return new Promise(async (resolve, reject) => {
    try {
        const db = await initDB();
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => {
        resolve(request.result);
        };
        request.onerror = () => {
        console.error('Error fetching activities:', request.error);
        reject('Error fetching activities');
        };
    } catch (error) {
        reject(error);
    }
  });
};

export const addActivityDB = (activity: Activity): Promise<void> => {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await initDB();
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onerror = () => {
        console.error('Transaction error on add:', transaction.error);
        reject(transaction.error);
      };

      const request = store.add(activity);
      request.onerror = () => {
        console.error('Add request failed:', request.error);
      };
    } catch (error) {
      reject(error);
    }
  });
};

export const updateActivityDB = (activity: Activity): Promise<void> => {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await initDB();
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onerror = () => {
        console.error('Transaction error on update:', transaction.error);
        reject(transaction.error);
      };

      const request = store.put(activity);
      request.onerror = () => {
        console.error('Update request failed:', request.error);
      };
    } catch (error) {
      reject(error);
    }
  });
};

export const deleteActivityDB = (id: string): Promise<void> => {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await initDB();
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onerror = () => {
        console.error('Transaction error on delete:', transaction.error);
        reject(transaction.error);
      };

      const request = store.delete(id);
      request.onerror = () => {
        console.error('Delete request failed:', request.error);
      };
    } catch (error) {
      reject(error);
    }
  });
};
