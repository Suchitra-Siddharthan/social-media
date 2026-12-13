-- Add image storage paths for posts in an existing database.
DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM USER_TAB_COLUMNS
    WHERE TABLE_NAME = 'POST' AND COLUMN_NAME = 'IMAGEURL';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE 'ALTER TABLE Post ADD (ImageURL VARCHAR2(500))';
    END IF;
END;
/
