import sequelize from "./sequelize";
import { runMigrations, ensureColumns } from "./migrations";
import "../models";

let cached = global.dbConnectState;
if (!cached) cached = global.dbConnectState = { promise: null, ready: false };

async function dbConnect() {
  if (cached.ready) return sequelize;
  if (!cached.promise) {
    cached.promise = sequelize
      .authenticate()
      .then(() => sequelize.sync()) // creates missing tables, never alters/drops existing ones
      .then(() => ensureColumns(sequelize)) // adds columns introduced by later versions
      .then(() => runMigrations(sequelize))
      .then(() => {
        cached.ready = true;
        return sequelize;
      })
      .catch((err) => {
        console.error("MySQL Connection Error:", err);
        cached.promise = null;
        throw err;
      });
  }
  return cached.promise;
}

export default dbConnect;
