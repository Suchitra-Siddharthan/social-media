-- Add role-based access to an existing USERS table.
DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM USER_TAB_COLUMNS
    WHERE TABLE_NAME = 'USERS' AND COLUMN_NAME = 'ROLE';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE
            'ALTER TABLE Users ADD (Role VARCHAR2(20) DEFAULT ''USER'' NOT NULL)';
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM USER_CONSTRAINTS
    WHERE TABLE_NAME = 'USERS' AND CONSTRAINT_NAME = 'CHK_USERS_ROLE';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE
            'ALTER TABLE Users ADD CONSTRAINT chk_users_role CHECK (Role IN (''USER'', ''ADMIN''))';
    END IF;

    EXECUTE IMMEDIATE
        'UPDATE Users SET Role = CASE ' ||
        'WHEN LOWER(Username) = ''admin'' THEN ''ADMIN'' ' ||
        'ELSE NVL(UPPER(Role), ''USER'') END';
    COMMIT;
END;
/
