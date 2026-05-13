// Import statements

import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Conversions from names of strings to numbers to for future data use
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_MAP = {Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6};

// Main app function
export default function App() {
  // States to keep track of user input and refresh rendering when user interacts
  const [selectedDays, setSelectedDays] = useState([]);
  const [startTime, setStartTime] = useState({ hour: 9, minute: 0 });
  const [endTime, setEndTime] = useState({ hour: 17, minute: 0 });
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [schedules, setSchedules] = useState([]);

  useEffect(() => {
    loadSchedules();
  }, []);

  // Load saved schedules from local storage
  const loadSchedules = async () => {
    try {
      const saved = await AsyncStorage.getItem('schedules');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Filter out invalid schedules/schedules for previous versions
        const validSchedules = parsed.filter(s =>
          s.startTime?.hour !== undefined &&
          s.startTime?.minute !== undefined &&
          s.endTime?.hour !== undefined &&
          s.endTime?.minute !== undefined
        );
        setSchedules(validSchedules);
        // Save cleaned schedules back if any were invalid
        if (validSchedules.length !== parsed.length) {
          await AsyncStorage.setItem('schedules', JSON.stringify(validSchedules));
        }
      }
    } catch (error) {
      console.error('Failed to load schedules:', error);
    }
  };

  // Save schedules to local storage
  const saveSchedules = async (newSchedules) => {
    try {
      await AsyncStorage.setItem('schedules', JSON.stringify(newSchedules));
      setSchedules(newSchedules);
    } catch (error) {
      console.error('Failed to save schedules:', error);
    }
  };

  // Add or remove a day from selection when user clicks selection button
  const toggleDay = (day) => {
    if (selectedDays.includes(day)) {
      setSelectedDays(selectedDays.filter((d) => d !== day));
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  };

  // Format time object as "HH:MM" string
  const formatTime = (time) => {
    if (!time || time.hour === undefined || time.minute === undefined) {
      return '00:00';
    }
    const hours = time.hour.toString().padStart(2, '0');
    const minutes = time.minute.toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  // Convert time object to Date for time picker
  const timeToDate = (time) => {
    const date = new Date();
    date.setHours(time?.hour ?? 9);
    date.setMinutes(time?.minute ?? 0);
    return date;
  };

  // Schedule Android alarms for each day in the schedule
  const scheduleNotificationsForSchedule = async (schedule) => {
    const { NativeModules } = require('react-native');
    const { RingerControl } = NativeModules;

    for (let i = 0; i < schedule.days.length; i++) {
      const day = schedule.days[i];
      const dayNum = DAY_MAP[day];
      const calendarDay = dayNum === 0 ? 1 : dayNum + 1;
      const baseCode = parseInt(schedule.id.slice(-6)) % 1000000;
      const startCode = baseCode * 100 + i * 2;
      const endCode = baseCode * 100 + i * 2 + 1;

      await RingerControl.scheduleAlarm(
        calendarDay,
        schedule.startTime.hour,
        schedule.startTime.minute,
        true,
        startCode
      );

      await RingerControl.scheduleAlarm(
        calendarDay,
        schedule.endTime.hour,
        schedule.endTime.minute,
        false,
        endCode
      );
    }
  };

  // Create and save a new schedule
  const addSchedule = async () => {
    if (selectedDays.length === 0) {
      Alert.alert('Error', 'Please select at least one day');
      return;
    }

    try {
      const newSchedule = {
        id: Date.now().toString(),
        days: [...selectedDays],
        startTime: startTime,
        endTime: endTime,
      };

      await scheduleNotificationsForSchedule(newSchedule);

      const updated = [...schedules, newSchedule];
      await saveSchedules(updated);

      setSelectedDays([]);

      Alert.alert('Success', 'Schedule added successfully!');
    } catch (error) {
      console.error('Error adding schedule:', error);
      Alert.alert('Error', 'Failed to add schedule: ' + error.message);
    }
  };

  // Remove a schedule
  const deleteSchedule = (id) => {
    const updated = schedules.filter((s) => s.id !== id);
    saveSchedules(updated);
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Weekly Silence</Text>

      {/* Day selection */}
      <View style={styles.section}>
        <Text style={styles.label}>Select Days:</Text>
        <View style={styles.daysContainer}>
          {DAYS.map((day) => (
            <TouchableOpacity
              key={day}
              style={[
                styles.dayButton,
                selectedDays.includes(day) && styles.dayButtonSelected,
              ]}
              onPress={() => toggleDay(day)}
            >
              <Text
                style={[
                  styles.dayText,
                  selectedDays.includes(day) && styles.dayTextSelected,
                ]}
              >
                {day}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Start time picker */}
      <View style={styles.section}>
        <Text style={styles.label}>Start Time:</Text>
        <TouchableOpacity
          style={styles.timeButton}
          onPress={() => setShowStartPicker(true)}
        >
          <Text style={styles.timeText}>{formatTime(startTime)}</Text>
        </TouchableOpacity>
        {showStartPicker && (
          <DateTimePicker
            value={timeToDate(startTime)}
            mode="time"
            is24Hour={true}
            onChange={(event, date) => {
              setShowStartPicker(false);
              if (date) {
                setStartTime({ hour: date.getHours(), minute: date.getMinutes() });
              }
            }}
          />
        )}
      </View>

      {/* End time picker */}
      <View style={styles.section}>
        <Text style={styles.label}>End Time:</Text>
        <TouchableOpacity
          style={styles.timeButton}
          onPress={() => setShowEndPicker(true)}
        >
          <Text style={styles.timeText}>{formatTime(endTime)}</Text>
        </TouchableOpacity>
        {showEndPicker && (
          <DateTimePicker
            value={timeToDate(endTime)}
            mode="time"
            is24Hour={true}
            onChange={(event, date) => {
              setShowEndPicker(false);
              if (date) {
                setEndTime({ hour: date.getHours(), minute: date.getMinutes() });
              }
            }}
          />
        )}
      </View>

      <TouchableOpacity style={styles.addButton} onPress={addSchedule}>
        <Text style={styles.addButtonText}>Add Schedule</Text>
      </TouchableOpacity>

      {/* List of active schedules */}
      <View style={styles.schedulesSection}>
        <Text style={styles.schedulesTitle}>Active Schedules:</Text>
        {schedules.length === 0 ? (
          <Text style={styles.emptyText}>No schedules yet</Text>
        ) : (
          schedules.map((schedule) => (
            <View key={schedule.id} style={styles.scheduleItem}>
              <View style={styles.scheduleInfo}>
                <Text style={styles.scheduleDays}>
                  {schedule.days.join(', ')}
                </Text>
                <Text style={styles.scheduleTime}>
                  {formatTime(schedule.startTime)} - {formatTime(schedule.endTime)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => deleteSchedule(schedule.id)}
              >
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
    padding: 20,
    paddingTop: 50,
  },
  header: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ddd',
    textAlign: 'center',
    marginBottom: 30,
  },
  section: {
    marginBottom: 25,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#aaa',
    marginBottom: 10,
  },
  daysContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayButton: {
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    backgroundColor: 'black',
    borderWidth: 2,
    borderColor: '#333',
  },
  dayButtonSelected: {
    backgroundColor: '#008',
    borderColor: '#aaa',
  },
  dayText: {
    fontSize: 14,
    color: '#aaa',
    fontWeight: '600',
  },
  dayTextSelected: {
    color: '#aaa',
  },
  timeButton: {
    backgroundColor: 'black',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#aaa',
  },
  timeText: {
    fontSize: 18,
    color: '#aaa',
    textAlign: 'center',
  },
  addButton: {
    backgroundColor: '#085',
    padding: 18,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  addButtonText: {
    color: '#aaa',
    fontSize: 18,
    fontWeight: 'bold',
  },
  schedulesSection: {
    marginTop: 30,
    marginBottom: 40,
  },
  schedulesTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#aaa',
    marginBottom: 15,
  },
  emptyText: {
    fontSize: 14,
    color: '#aaa',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 20,
  },
  scheduleItem: {
    backgroundColor: 'black',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#aaa',
  },
  scheduleInfo: {
    flex: 1,
  },
  scheduleDays: {
    fontSize: 16,
    fontWeight: '600',
    color: '#aaa',
    marginBottom: 4,
  },
  scheduleTime: {
    fontSize: 14,
    color: '#666',
  },
  deleteButton: {
    backgroundColor: '#800',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 6,
  },
  deleteButtonText: {
    color: '#aaa',
    fontSize: 14,
    fontWeight: '600',
  },
});