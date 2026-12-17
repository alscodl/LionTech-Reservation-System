package com.liontech.project;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

// 앱 전체가 뜨는지 확인 (MySQL 대신 H2, 설정은 application-test.yml)
@SpringBootTest
@ActiveProfiles("test")
class ProjectApplicationTests {

	@Test
	void contextLoads() {
	}

}
