const { DataTypes } = require("sequelize");

module.exports = {
    async up(queryInterface) {
        const columns = await queryInterface.describeTable("backup_providers");

        if (!columns.region)
            await queryInterface.addColumn("backup_providers", "region", { type: DataTypes.STRING, allowNull: true });
        if (!columns.bucket)
            await queryInterface.addColumn("backup_providers", "bucket", { type: DataTypes.STRING, allowNull: true });
    },
};
