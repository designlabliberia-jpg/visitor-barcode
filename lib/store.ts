import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

export interface Office {
  id: string;
  name: string;
  code: string;
  visitors: Visitor[];
}

export interface Visitor {
  id: string;
  visitorName: string;
  officeId: string;
  checkInTime: string;
  checkedOut: boolean;
}

const DATA_FILE = path.join(process.cwd(), '.data', 'offices.json');

// Ensure data directory exists
if (!fs.existsSync(path.dirname(DATA_FILE))) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
}

// Read data from file
function readData(): Office[] {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(data);
    }
    return [];
  } catch (error) {
    console.error('Error reading data file:', error);
    return [];
  }
}

// Write data to file
function writeData(offices: Office[]): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(offices, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing data file:', error);
  }
}

class Store {
  private offices: Office[] = [];

  constructor() {
    this.offices = readData();
  }

  private save() {
    writeData(this.offices);
  }

  createOffice(name: string): Office {
    const office: Office = {
      id: uuidv4(),
      name,
      code: name.substring(0, 3).toUpperCase() + Math.floor(1000 + Math.random() * 9000).toString(),
      visitors: []
    };
    this.offices.push(office);
    this.save();
    return office;
  }

  getOffices(): Office[] {
    // Reload from file in case other processes modified it
    this.offices = readData();
    return this.offices;
  }

  getOffice(id: string): Office | undefined {
    this.offices = readData();
    return this.offices.find(o => o.id === id);
  }

  findOfficeByCode(code: string): Office | undefined {
    this.offices = readData();
    return this.offices.find(o => o.code === code);
  }

  createVisitor(visitorName: string, officeId: string): Visitor {
    this.offices = readData();
    const visitor: Visitor = {
      id: uuidv4(),
      visitorName,
      officeId,
      checkInTime: new Date().toISOString(),
      checkedOut: false
    };
    const office = this.offices.find(o => o.id === officeId);
    if (office) {
      office.visitors.push(visitor);
      this.save();
      return visitor;
    }
    throw new Error('Office not found');
  }

  checkOutVisitor(visitorId: string): boolean {
    this.offices = readData();
    for (const office of this.offices) {
      const visitor = office.visitors.find(v => v.id === visitorId);
      if (visitor) {
        visitor.checkedOut = true;
        this.save();
        return true;
      }
    }
    return false;
  }
}

export const store = new Store();
